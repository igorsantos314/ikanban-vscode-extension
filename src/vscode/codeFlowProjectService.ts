import {
  FileType,
  RelativePattern,
  Uri,
  workspace,
  type WorkspaceConfiguration,
} from 'vscode';
import {
  CODE_FLOW_LIMITS,
  type CodeFlowDirectoryEntry,
  type CodeFlowDirectoryResponse,
  type CodeFlowFileSearchResponse,
  type CodeFlowFileSearchResult,
  type CodeFlowWorkspaceInfo,
} from '../shared/codeflow';
import { LruCache } from '../application/codeflow/lruCache';
import {
  DEFAULT_EXCLUDED_DIRECTORIES,
  escapeGlob,
  isExcludedPath,
  isPathInside,
  normalizeRelativePath,
  parentDirectories,
} from '../application/codeflow/projectPaths';
import { languageIdFromPath } from '../infrastructure/codeflow/classify';
import type { WorkspaceFolderLike } from './workspaceResolver';

const DIRECTORY_CACHE_ENTRIES = 100;
const DIRECTORY_ENTRY_LIMIT = CODE_FLOW_LIMITS.directoryEntries;
const FILE_SEARCH_LIMIT = CODE_FLOW_LIMITS.searchResults;

export class CodeFlowProjectService {
  private readonly folders = new Map<string, WorkspaceFolderLike>();
  private readonly cache = new LruCache<string, CodeFlowDirectoryEntry[]>({
    maxEntries: DIRECTORY_CACHE_ENTRIES,
  });

  constructor(
    folders: readonly WorkspaceFolderLike[],
    private readonly defaultWorkspaceId: string,
  ) {
    for (const folder of folders) {
      this.folders.set(folder.uri.toString(), folder);
    }
  }

  listWorkspaces(): CodeFlowWorkspaceInfo[] {
    return [...this.folders.entries()].map(([id, folder]) => ({
      id,
      name: folder.name,
      uri: id,
    }));
  }

  get defaultWorkspace(): string {
    return this.defaultWorkspaceId;
  }

  getWorkspace(workspaceId: string): WorkspaceFolderLike {
    const folder = this.folders.get(workspaceId);
    if (!folder) {
      throw new Error('The requested workspace folder is not authorized.');
    }
    return folder;
  }

  async listDirectory(
    workspaceId: string,
    relativePath: string,
    refresh = false,
  ): Promise<CodeFlowDirectoryResponse> {
    const folder = this.getWorkspace(workspaceId);
    const normalized = normalizeRelativePath(relativePath);
    const key = cacheKey(workspaceId, normalized);
    if (!refresh) {
      const cached = this.cache.get(key);
      if (cached) {
        return {
          workspaceId,
          relativePath: normalized,
          entries: cached,
        };
      }
    }
    const directoryUri = resolveWorkspaceUri(folder, normalized);
    const stat = await workspace.fs.stat(directoryUri);
    if (stat.type & FileType.SymbolicLink) {
      throw new Error('Code Flow does not traverse symbolic links.');
    }
    if (!(stat.type & FileType.Directory)) {
      throw new Error('The requested path is not a directory.');
    }
    const raw = await workspace.fs.readDirectory(directoryUri);
    const excludes = this.configuredExcludes();
    const entries: CodeFlowDirectoryEntry[] = [];
    for (const [name, type] of raw) {
      const childPath = normalizeRelativePath(
        normalized ? `${normalized}/${name}` : name,
      );
      if (isExcludedPath(childPath, excludes)) {
        continue;
      }
      const childUri = Uri.joinPath(
        folder.uri as Uri,
        ...childPath.split('/').filter(Boolean),
      );
      const entryType: CodeFlowDirectoryEntry['type'] =
        type & FileType.SymbolicLink
          ? 'symlink'
          : type & FileType.Directory
            ? 'directory'
            : 'file';
      entries.push({
        name,
        relativePath: childPath,
        uri: childUri.toString(),
        type: entryType,
        ...(entryType === 'file'
          ? { language: languageIdFromPath(name) }
          : {}),
      });
    }
    entries.sort(compareEntries);
    const partial = entries.length > DIRECTORY_ENTRY_LIMIT;
    const limited = entries.slice(0, DIRECTORY_ENTRY_LIMIT);
    this.cache.set(key, limited);
    return {
      workspaceId,
      relativePath: normalized,
      entries: limited,
      ...(partial
        ? {
            partial: true,
            message: `The directory contains more than ${DIRECTORY_ENTRY_LIMIT} visible entries.`,
          }
        : {}),
    };
  }

  async searchFiles(
    workspaceId: string,
    query: string,
  ): Promise<CodeFlowFileSearchResponse> {
    const folder = this.getWorkspace(workspaceId);
    const trimmed = query.trim();
    if (!trimmed) {
      return { results: [] };
    }
    const pattern = new RelativePattern(
      folder.uri as Uri,
      `**/*${escapeGlob(trimmed)}*`,
    );
    const exclude = exclusionGlob(this.configuredExcludes());
    const matches = await workspace.findFiles(pattern, exclude, FILE_SEARCH_LIMIT);
    const results: CodeFlowFileSearchResult[] = [];
    for (const uri of matches) {
      const relativePath = normalizeRelativePath(
        workspace.asRelativePath(uri, false),
      );
      if (isExcludedPath(relativePath, this.configuredExcludes())) {
        continue;
      }
      const name = uri.path.split('/').pop() ?? relativePath;
      results.push({
        name,
        relativePath,
        uri: uri.toString(),
        ...(languageIdFromPath(name) ? { language: languageIdFromPath(name) } : {}),
      });
    }
    return {
      results: results.slice(0, FILE_SEARCH_LIMIT),
      ...(matches.length >= FILE_SEARCH_LIMIT
        ? {
            partial: true,
            message: `The file search reached its ${FILE_SEARCH_LIMIT}-result limit.`,
          }
        : {}),
    };
  }

  invalidate(uri: string): void {
    const parsed = Uri.parse(uri);
    for (const [workspaceId, folder] of this.folders) {
      if (!isPathInside(folder.uri.path, parsed.path)) {
        continue;
      }
      const relative = normalizeRelativePath(
        parsed.path.slice(folder.uri.path.length).replace(/^\/+/, ''),
      );
      const targets = new Set([relative, ...parentDirectories(relative)]);
      this.cache.deleteWhere((key) => {
        const [keyWorkspace, keyPath] = splitCacheKey(key);
        return keyWorkspace === workspaceId && targets.has(keyPath);
      });
      return;
    }
  }

  private configuredExcludes(): string[] {
    const files = workspace.getConfiguration('files');
    const search = workspace.getConfiguration('search');
    return [
      ...Object.keys(readExclude(files)),
      ...Object.keys(readExclude(search)),
    ];
  }
}

function readExclude(configuration: WorkspaceConfiguration): Record<string, boolean> {
  const value = configuration.get<Record<string, boolean>>('exclude', {});
  return Object.fromEntries(
    Object.entries(value).filter(([, enabled]) => enabled === true),
  );
}

function resolveWorkspaceUri(folder: WorkspaceFolderLike, relativePath: string): Uri {
  const segments = normalizeRelativePath(relativePath).split('/').filter(Boolean);
  const uri = Uri.joinPath(folder.uri as Uri, ...segments);
  if (!isPathInside(folder.uri.path, uri.path)) {
    throw new Error('The requested path is outside the authorized workspace.');
  }
  return uri;
}

function cacheKey(workspaceId: string, relativePath: string): string {
  return `${workspaceId}\u0000${relativePath}`;
}

function splitCacheKey(key: string): [string, string] {
  const index = key.indexOf('\u0000');
  return index >= 0 ? [key.slice(0, index), key.slice(index + 1)] : [key, ''];
}

function compareEntries(
  left: CodeFlowDirectoryEntry,
  right: CodeFlowDirectoryEntry,
): number {
  const rank = (entry: CodeFlowDirectoryEntry) =>
    entry.type === 'directory' ? 0 : entry.type === 'file' ? 1 : 2;
  const byType = rank(left) - rank(right);
  return byType !== 0 ? byType : left.name.localeCompare(right.name);
}

function exclusionGlob(configured: readonly string[]): string {
  const names = new Set<string>([
    ...DEFAULT_EXCLUDED_DIRECTORIES,
    ...configured
      .map((value) => value.replace(/\\/g, '/').replace(/^\*\*\//, '').replace(/\/\*\*$/, ''))
      .filter(Boolean),
  ]);
  return `**/{${[...names].join(',')}}/**`;
}
