import { RelativePattern, Uri, workspace, type Disposable } from 'vscode';
import type { UriLike } from '../application/ports';
import {
  languageIdFromPath,
  supportedLanguageId,
} from '../infrastructure/codeflow/classify';
import { Debouncer } from './debounce';

const CODE_FLOW_WATCH_GLOB = '**/*.{dart,ts,mts,cts,tsx,js,mjs,cjs,jsx}';

export class CodeFlowWatcher {
  private readonly disposables: Disposable[] = [];
  private readonly pendingUris = new Set<string>();
  private readonly debouncer: Debouncer;
  private disposed = false;

  constructor(
    rootUri: UriLike,
    private readonly onChange: (uris: readonly string[]) => Promise<void>,
    private readonly log?: (message: string, error?: unknown) => void,
  ) {
    const collect = (uri: Uri) => {
      this.pendingUris.add(uri.toString());
      this.debouncer.schedule();
    };
    this.debouncer = new Debouncer(250, () => this.fire());
    this.disposables.push(
      workspace.onDidChangeTextDocument((event) => {
        if (supportedLanguageId(event.document.languageId)) {
          collect(event.document.uri);
        }
      }),
      workspace.onDidSaveTextDocument((document) => {
        if (supportedLanguageId(document.languageId)) {
          collect(document.uri);
        }
      }),
      workspace.onDidRenameFiles((event) => {
        for (const file of event.files) {
          if (languageIdFromPath(file.oldUri.fsPath)) {
            collect(file.oldUri);
          }
          if (languageIdFromPath(file.newUri.fsPath)) {
            collect(file.newUri);
          }
        }
      }),
      workspace.onDidDeleteFiles((event) => {
        for (const uri of event.files) {
          if (languageIdFromPath(uri.fsPath)) {
            collect(uri);
          }
        }
      }),
      workspace.onDidChangeWorkspaceFolders(() => {
        void this.invalidateAll();
      }),
      workspace.onDidChangeConfiguration((event) => {
        if (
          event.affectsConfiguration('dart') ||
          event.affectsConfiguration('typescript') ||
          event.affectsConfiguration('javascript') ||
          event.affectsConfiguration('ikanban.codeFlow')
        ) {
          void this.invalidateAll();
        }
      }),
    );
    const roots =
      workspace.workspaceFolders?.map((folder) => folder.uri) ?? [rootUri as Uri];
    for (const root of roots) {
      const fileWatcher = workspace.createFileSystemWatcher(
        new RelativePattern(root, CODE_FLOW_WATCH_GLOB),
      );
      this.disposables.push(
        fileWatcher,
        fileWatcher.onDidChange(collect),
        fileWatcher.onDidCreate(collect),
        fileWatcher.onDidDelete(collect),
      );
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.debouncer.dispose();
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
  }

  private async invalidateAll(): Promise<void> {
    this.pendingUris.clear();
    await this.fire(true);
  }

  private async fire(all = false): Promise<void> {
    if (this.disposed) {
      return;
    }
    const uris = [...this.pendingUris];
    this.pendingUris.clear();
    if (!all && uris.length === 0) {
      return;
    }
    try {
      await this.onChange(all ? [] : uris);
    } catch (error) {
      this.log?.('Code Flow watcher failed', error);
    }
  }
}
