import { RelativePattern, Uri, workspace, type Disposable } from 'vscode';
import type { UriLike } from '../application/ports';
import { Debouncer } from './debounce';

export class OpenSpecWatcher {
  private readonly watchers: Array<ReturnType<typeof workspace.createFileSystemWatcher>> = [];
  private readonly disposables: Disposable[] = [];
  private readonly debouncer: Debouncer;
  private readonly pending = new Set<string>();
  private disposed = false;

  constructor(
    private readonly rootUri: UriLike,
    private readonly onRefresh: (paths: readonly string[]) => Promise<void>,
    private readonly log?: (message: string, error?: unknown) => void,
    debounceMs = 250,
  ) {
    const patterns = ['openspec/**/*.md', 'openspec/config.yaml'];
    for (const pattern of patterns) {
      const watcher = workspace.createFileSystemWatcher(
        new RelativePattern(rootUri as Uri, pattern),
      );
      const collect = (uri: Uri) => {
        this.pending.add(relativePath(this.rootUri, uri));
        this.debouncer.schedule();
      };
      this.watchers.push(watcher);
      this.disposables.push(
        watcher.onDidCreate(collect),
        watcher.onDidChange(collect),
        watcher.onDidDelete(collect),
      );
    }
    this.debouncer = new Debouncer(debounceMs, () => this.fire());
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
    for (const watcher of this.watchers) {
      watcher.dispose();
    }
  }

  private async fire(): Promise<void> {
    if (this.disposed) {
      return;
    }
    const paths = [...this.pending];
    this.pending.clear();
    try {
      await this.onRefresh(paths);
    } catch (error) {
      this.log?.('OpenSpec refresh failed', error);
    }
  }
}

function relativePath(rootUri: UriLike, uri: Uri): string {
  const root = rootUri.path.replace(/\/$/, '');
  return uri.path.startsWith(`${root}/`) ? uri.path.slice(root.length + 1) : uri.path;
}
