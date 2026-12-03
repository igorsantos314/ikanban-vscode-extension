import { randomBytes } from 'node:crypto';
import {
  Range,
  Selection,
  Uri,
  ViewColumn,
  window,
  workspace,
  type Disposable,
  type OutputChannel,
  type Webview,
  type WebviewPanel,
} from 'vscode';
import type { BoardSnapshot } from '../shared/board';
import type { CodeFlowPatch, CodeFlowStatus } from '../shared/codeflow';
import type { OpenSpecIndex } from '../shared/openspec';
import type { ProtocolResponse, WebviewPushMessage } from '../shared/protocol';
import type { BoardSession } from './session';
import { BoardWatcher } from './boardWatcher';
import { CodeFlowRouter } from './codeFlowRouter';
import { CodeFlowWatcher } from './codeFlowWatcher';
import type { DiagnosticsManager } from './diagnosticsManager';
import { toProtocolError } from './errorMapper';
import {
  MessageRouter,
  type ProtocolFileRange,
  type RouterHost,
} from './messageRouter';
import { OpenSpecMessageRouter } from './openspecMessageRouter';
import { OpenSpecWatcher } from './openspecWatcher';
import { PanelMessageRouter } from './panelMessageRouter';
import { buildMissingAssetsHtml, buildWebviewHtml } from './webviewHtml';

export interface BoardPanelDependencies {
  extensionUri: Uri;
  session: BoardSession;
  diagnostics: DiagnosticsManager;
  output: OutputChannel;
}

export type PanelArea = 'board' | 'openSpec' | 'codeFlow';

export class BoardPanel {
  private static current: BoardPanel | undefined;

  static get currentPanel(): BoardPanel | undefined {
    return BoardPanel.current;
  }

  static async show(
    dependencies: BoardPanelDependencies,
    area?: PanelArea,
  ): Promise<BoardPanel> {
    const rootKey = dependencies.session.rootUri.toString();
    if (BoardPanel.current) {
      if (BoardPanel.current.rootKey === rootKey) {
        BoardPanel.current.panel.reveal();
        await BoardPanel.current.refresh();
        if (area) {
          await BoardPanel.current.activateArea(area);
        }
        return BoardPanel.current;
      }
      BoardPanel.current.dispose();
    }

    const panel = window.createWebviewPanel(
      'ikanban.board',
      'iKanban',
      ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: false,
        localResourceRoots: [distRoot(dependencies.extensionUri)],
      },
    );
    const instance = new BoardPanel(panel, dependencies, area);
    BoardPanel.current = instance;
    await instance.initialize();
    return instance;
  }

  static async restore(
    panel: WebviewPanel,
    dependencies: BoardPanelDependencies,
  ): Promise<BoardPanel> {
    BoardPanel.current?.dispose();
    const instance = new BoardPanel(panel, dependencies);
    BoardPanel.current = instance;
    await instance.initialize();
    return instance;
  }

  private readonly disposables: Disposable[] = [];
  private watcher: BoardWatcher | undefined;
  private openspecWatcher: OpenSpecWatcher | undefined;
  private codeFlowWatcher: CodeFlowWatcher | undefined;
  private router: PanelMessageRouter | undefined;
  private readonly rootKey: string;
  private version = 0;
  private disposed = false;

  private constructor(
    private readonly panel: WebviewPanel,
    private readonly dependencies: BoardPanelDependencies,
    private readonly area?: PanelArea,
  ) {
    this.rootKey = dependencies.session.rootUri.toString();
  }

  get session(): BoardSession {
    return this.dependencies.session;
  }

  get rootUriKey(): string {
    return this.rootKey;
  }

  get webview(): Webview {
    return this.panel.webview;
  }

  async initialize(): Promise<void> {
    this.panel.webview.html = await this.html();

    const boardRouter = new MessageRouter(
      this.dependencies.session.service,
      this.routerHost(),
    );
    const openspecRouter = new OpenSpecMessageRouter(
      this.dependencies.session.openspec,
      {
        post: async (message) => this.pushResponse(message),
        canMutate: () => workspace.isTrusted,
        log: (message, error) => this.log(message, error),
      },
    );
    const codeFlowRouter = new CodeFlowRouter(
      this.dependencies.session.codeFlow,
      {
        post: async (message) => this.pushResponse(message),
        log: (message, error) => this.log(message, error),
      },
      this.dependencies.session.codeFlowWorkspaces,
    );
    this.router = new PanelMessageRouter(
      boardRouter,
      openspecRouter,
      (response) => this.pushResponse(response),
      codeFlowRouter,
    );
    this.dependencies.session.codeFlow.attachDiagnosticsSink((event) => {
      const details = [
        event.type,
        event.traceId ? `trace=${event.traceId}` : undefined,
        event.sessionId ? `session=${event.sessionId}` : undefined,
        event.generation !== undefined ? `generation=${event.generation}` : undefined,
        event.operation ? `operation=${event.operation}` : undefined,
        event.durationMs !== undefined ? `duration=${event.durationMs}ms` : undefined,
        event.resultCount !== undefined ? `results=${event.resultCount}` : undefined,
        event.cache ? `cache=${event.cache}` : undefined,
        event.errorCategory ? `error=${event.errorCategory}` : undefined,
        event.message,
      ]
        .filter((part): part is string => Boolean(part))
        .join(' ');
      this.log(`[codeflow] ${details}`);
    });
    this.openspecWatcher = new OpenSpecWatcher(
      this.dependencies.session.rootUri,
      async (paths) => {
        await this.refreshOpenSpec(paths);
      },
      (message, error) => this.log(message, error),
    );
    this.codeFlowWatcher = new CodeFlowWatcher(
      this.dependencies.session.rootUri,
      async (uris) => {
        for (const uri of uris) {
          this.dependencies.session.codeFlowWorkspaces.project.invalidate(uri);
        }
        for (const service of this.dependencies.session.codeFlowWorkspaces.allServices()) {
          const sessionId = service.activeSessionId;
          if (!sessionId) {
            continue;
          }
          const patch = service.invalidate(sessionId, uris);
          await this.pushCodeFlowUpdate(patch);
        }
      },
      (message, error) => this.log(message, error),
    );
    this.watcher = new BoardWatcher(
      this.dependencies.session.rootUri,
      this.dependencies.session.store,
      async () => {
        await this.refresh();
      },
      (message, error) => this.log(message, error),
      async (uris) => {
        const service = this.dependencies.session.service;
        for (const raw of uris) {
          const uri = Uri.parse(raw);
          const parts = uri.path.split('/').filter((part) => part.length > 0);
          const index = parts.lastIndexOf('.ikanban');
          const columnId = index >= 0 ? parts[index + 1] : undefined;
          const fileName = parts[parts.length - 1] ?? '';
          if (
            columnId &&
            fileName !== 'board.yaml' &&
            fileName !== 'column.yaml' &&
            fileName.endsWith('.yaml')
          ) {
            await service.invalidateColumnIndex(columnId);
          } else {
            await service.invalidateAllIndexes();
          }
        }
      },
    );

    this.disposables.push(
      this.panel.webview.onDidReceiveMessage((message: unknown) => {
        void this.router?.handle(message);
      }),
      this.panel.onDidChangeViewState((event) => {
        if (event.webviewPanel.visible) {
          void this.refresh();
        }
      }),
      this.panel.onDidDispose(() => this.cleanup()),
    );
  }

  async refresh(): Promise<BoardSnapshot | undefined> {
    if (this.disposed) {
      return undefined;
    }
    try {
      const snapshot = await this.dependencies.session.service.loadBoard();
      this.dependencies.diagnostics.publish(snapshot.issues);
      await this.pushSnapshot(snapshot);
      return snapshot;
    } catch (error) {
      this.log('Could not refresh the board', error);
      const mapped = toProtocolError(error);
      await this.push({ type: 'board/error', error: mapped, version: ++this.version });
      return undefined;
    }
  }

  async pushSnapshot(snapshot: BoardSnapshot): Promise<void> {
    this.dependencies.diagnostics.publish(snapshot.issues);
    await this.push({ type: 'board/updated', snapshot, version: ++this.version });
  }

  async activateArea(area: PanelArea): Promise<void> {
    if (area === 'openSpec') {
      await this.refreshOpenSpec([]);
    }
    await this.push({ type: 'area/activated', area, version: ++this.version });
  }

  async pushCodeFlowUpdate(patch: CodeFlowPatch): Promise<void> {
    await this.push({ type: 'codeflow/updated', patch, version: ++this.version });
  }

  async pushCodeFlowStatus(
    sessionId: string,
    generation: number,
    status: CodeFlowStatus,
  ): Promise<void> {
    await this.push({
      type: 'codeflow/status',
      sessionId,
      generation,
      status,
      version: ++this.version,
    });
  }

  async pushCodeFlowAvailability(available: boolean, message?: string): Promise<void> {
    await this.push({
      type: 'codeflow/availability',
      available,
      ...(message ? { message } : {}),
      version: ++this.version,
    });
  }

  logCodeFlowDiagnostics(): void {
    const report = this.dependencies.session.codeFlow.diagnosticsReport();
    this.log(
      [
        '[codeflow] diagnostics',
        `session=${report.sessionId ?? 'none'}`,
        `nodes=${report.nodes}`,
        `edges=${report.edges}`,
        `occurrences=${report.occurrences}`,
        `activeRequests=${report.activeRequests}`,
        `queuedRequests=${report.queuedRequests}`,
        `outgoingCache=${report.caches.outgoing.entries}/${report.caches.outgoing.bytes}B`,
        `implementationCache=${report.caches.implementations.entries}/${report.caches.implementations.bytes}B`,
        `sourceCache=${report.caches.source.entries}/${report.caches.source.bytes}B`,
        `latest=${report.latestEvent?.type ?? 'none'}`,
        `latestError=${report.latestError?.message ?? 'none'}`,
      ].join(' '),
    );
  }

  async refreshOpenSpec(paths: readonly string[]): Promise<OpenSpecIndex | undefined> {
    if (this.disposed) {
      return undefined;
    }
    try {
      const index = await this.dependencies.session.openspec.refreshFromPaths(paths);
      await this.push({ type: 'openspec/updated', index, version: ++this.version });
      return index;
    } catch (error) {
      this.log('Could not refresh OpenSpec data', error);
      const mapped = toProtocolError(error);
      await this.push({ type: 'openspec/error', error: mapped, version: ++this.version });
      return undefined;
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.panel.dispose();
    this.cleanup();
  }

  private cleanup(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.watcher?.dispose();
    this.openspecWatcher?.dispose();
    this.codeFlowWatcher?.dispose();
    this.dependencies.session.codeFlowWorkspaces.reset();
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    if (BoardPanel.current === this) {
      BoardPanel.current = undefined;
    }
  }

  private async html(): Promise<string> {
    const root = distRoot(this.dependencies.extensionUri);
    const script = Uri.joinPath(root, 'assets', 'index.js');
    const style = Uri.joinPath(root, 'assets', 'index.css');
    try {
      await workspace.fs.stat(script);
      await workspace.fs.stat(style);
    } catch {
      return buildMissingAssetsHtml('iKanban');
    }

    return buildWebviewHtml({
      cspSource: this.panel.webview.cspSource,
      nonce: randomBytes(16).toString('hex'),
      scriptUri: this.panel.webview.asWebviewUri(script).toString(),
      styleUri: this.panel.webview.asWebviewUri(style).toString(),
      title: 'iKanban',
      ...(this.area ? { area: this.area } : {}),
    });
  }

  private routerHost(): RouterHost {
    return {
      post: async (message: ProtocolResponse) => {
        await this.panel.webview.postMessage(message);
      },
      publishSnapshot: (snapshot) => this.dependencies.diagnostics.publish(snapshot.issues),
      openFile: (uri, range) => this.openFile(uri, range),
      canMutate: () => workspace.isTrusted,
      log: (message, error) => this.log(message, error),
    };
  }

  private async openFile(uriString: string, range?: ProtocolFileRange): Promise<void> {
    const uri = Uri.parse(uriString);
    const document = await workspace.openTextDocument(uri);
    const editor = await window.showTextDocument(document, { preview: false });
    if (range) {
      const selection = new Selection(
        range.startLine,
        range.startColumn,
        range.endLine,
        range.endColumn,
      );
      editor.selection = selection;
      editor.revealRange(
        new Range(range.startLine, range.startColumn, range.endLine, range.endColumn),
      );
    }
  }

  private async push(message: WebviewPushMessage): Promise<void> {
    try {
      await this.panel.webview.postMessage(message);
    } catch (error) {
      this.log('Could not post a message to the board webview', error);
    }
  }

  private async pushResponse(message: ProtocolResponse): Promise<void> {
    try {
      await this.panel.webview.postMessage(message);
    } catch (error) {
      this.log('Could not post a protocol response to the board webview', error);
    }
  }

  private log(message: string, error?: unknown): void {
    this.dependencies.output.appendLine(
      `[${new Date().toISOString()}] ${message}${error ? `: ${String(error)}` : ''}`,
    );
    if (error instanceof Error && error.stack) {
      this.dependencies.output.appendLine(error.stack);
    }
  }
}

function distRoot(extensionUri: Uri): Uri {
  return Uri.joinPath(extensionUri, 'dist', 'webview');
}
