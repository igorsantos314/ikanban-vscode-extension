import type { UriLike, WorkspaceFileSystem } from '../../application/ports';
import type { OpenSpecDiagnostic } from '../../shared/openspec';

export interface OpenSpecFile {
  relativePath: string;
  uri: UriLike;
  text: string;
  mtime: number;
}

export interface OpenSpecChangeFiles {
  name: string;
  path: string;
  active: boolean;
  archivedAt?: string;
  files: OpenSpecFile[];
}

export interface OpenSpecScan {
  found: boolean;
  rootUri: UriLike;
  openspecUri: UriLike;
  config?: OpenSpecFile;
  specifications: OpenSpecFile[];
  changes: OpenSpecChangeFiles[];
  archivedChanges: OpenSpecChangeFiles[];
  diagnostics: OpenSpecDiagnostic[];
}

const MAX_DEPTH = 12;
const MAX_FILES = 5000;

export async function scanOpenSpec(
  fs: WorkspaceFileSystem,
  rootUri: UriLike,
): Promise<OpenSpecScan> {
  const openspecUri = fs.joinPath(rootUri, 'openspec');
  const diagnostics: OpenSpecDiagnostic[] = [];
  if (!(await fs.exists(openspecUri))) {
    return {
      found: false,
      rootUri,
      openspecUri,
      specifications: [],
      changes: [],
      archivedChanges: [],
      diagnostics,
    };
  }

  let rootEntries;
  try {
    rootEntries = await fs.readDirectory(openspecUri);
  } catch (error) {
    diagnostics.push({
      path: 'openspec',
      message: `Could not read the OpenSpec directory: ${messageOf(error)}`,
      severity: 'error',
      code: 'discovery/root-unreadable',
    });
    return {
      found: false,
      rootUri,
      openspecUri,
      specifications: [],
      changes: [],
      archivedChanges: [],
      diagnostics,
    };
  }

  let config: OpenSpecFile | undefined;
  const configEntry = rootEntries.find((entry) => entry.name === 'config.yaml');
  if (configEntry && configEntry.type === 'file') {
    const uri = fs.joinPath(openspecUri, 'config.yaml');
    config = await readFile(fs, rootUri, uri, diagnostics);
  }

  const specifications: OpenSpecFile[] = [];
  const specsUri = fs.joinPath(openspecUri, 'specs');
  if (await isDirectory(fs, specsUri)) {
    const files = await walk(fs, rootUri, specsUri, 'openspec/specs', diagnostics);
    for (const file of files) {
      if (file.relativePath.endsWith('/spec.md')) {
        specifications.push(file);
      }
    }
  }

  const changes: OpenSpecChangeFiles[] = [];
  const archivedChanges: OpenSpecChangeFiles[] = [];
  const changesUri = fs.joinPath(openspecUri, 'changes');
  if (await isDirectory(fs, changesUri)) {
    const entries = await safeReadDirectory(fs, changesUri, diagnostics);
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.type === 'symlink') {
        continue;
      }
      if (entry.name === 'archive' && entry.type === 'directory') {
        const archiveUri = fs.joinPath(changesUri, entry.name);
        const archiveEntries = await safeReadDirectory(fs, archiveUri, diagnostics);
        for (const archived of archiveEntries) {
          if (archived.type !== 'directory' || archived.name.startsWith('.')) {
            continue;
          }
          const directory = fs.joinPath(archiveUri, archived.name);
          const files = await walk(
            fs,
            rootUri,
            directory,
            `openspec/changes/archive/${archived.name}`,
            diagnostics,
          );
          const date = /^(\d{4}-\d{2}-\d{2})-/.exec(archived.name)?.[1];
          archivedChanges.push({
            name: archived.name,
            path: `openspec/changes/archive/${archived.name}`,
            active: false,
            ...(date ? { archivedAt: date } : {}),
            files,
          });
        }
        continue;
      }
      if (entry.type !== 'directory') {
        continue;
      }
      const directory = fs.joinPath(changesUri, entry.name);
      const files = await walk(
        fs,
        rootUri,
        directory,
        `openspec/changes/${entry.name}`,
        diagnostics,
      );
      changes.push({
        name: entry.name,
        path: `openspec/changes/${entry.name}`,
        active: true,
        files,
      });
    }
  }

  return {
    found: true,
    rootUri,
    openspecUri,
    ...(config ? { config } : {}),
    specifications,
    changes,
    archivedChanges,
    diagnostics,
  };
}

async function walk(
  fs: WorkspaceFileSystem,
  rootUri: UriLike,
  directory: UriLike,
  relativeDirectory: string,
  diagnostics: OpenSpecDiagnostic[],
  depth = 0,
  state = { count: 0 },
): Promise<OpenSpecFile[]> {
  if (depth > MAX_DEPTH || state.count >= MAX_FILES) {
    return [];
  }
  const files: OpenSpecFile[] = [];
  const entries = await safeReadDirectory(fs, directory, diagnostics);
  for (const entry of entries) {
    if (state.count >= MAX_FILES) {
      break;
    }
    if (entry.name.startsWith('.')) {
      continue;
    }
    if (entry.type === 'symlink') {
      diagnostics.push({
        path: `${relativeDirectory}/${entry.name}`,
        message: 'Symbolic links are not followed by the OpenSpec Explorer.',
        severity: 'warning',
        code: 'discovery/symlink-skipped',
      });
      continue;
    }
    const child = fs.joinPath(directory, entry.name);
    const relativePath = `${relativeDirectory}/${entry.name}`;
    if (entry.type === 'directory') {
      const nested = await walk(
        fs,
        rootUri,
        child,
        relativePath,
        diagnostics,
        depth + 1,
        state,
      );
      files.push(...nested);
    } else if (entry.type === 'file' && entry.name.endsWith('.md')) {
      if (!isContained(fs, rootUri, child)) {
        diagnostics.push({
          path: relativePath,
          message: 'The file is outside the selected workspace and was ignored.',
          severity: 'error',
          code: 'discovery/outside-workspace',
        });
        continue;
      }
      const file = await readFile(fs, rootUri, child, diagnostics);
      if (file) {
        files.push(file);
        state.count += 1;
      }
    }
  }
  return files;
}

async function readFile(
  fs: WorkspaceFileSystem,
  rootUri: UriLike,
  uri: UriLike,
  diagnostics: OpenSpecDiagnostic[],
): Promise<OpenSpecFile | undefined> {
  const relativePath = relativeTo(fs, rootUri, uri);
  try {
    const bytes = await fs.readFile(uri);
    const stat = await fs.stat(uri);
    return {
      relativePath,
      uri,
      text: new TextDecoder().decode(bytes),
      mtime: stat.mtime,
    };
  } catch (error) {
    diagnostics.push({
      path: relativePath,
      message: `Could not read the document: ${messageOf(error)}`,
      severity: 'warning',
      code: 'discovery/read-failed',
    });
    return undefined;
  }
}

async function safeReadDirectory(
  fs: WorkspaceFileSystem,
  uri: UriLike,
  diagnostics: OpenSpecDiagnostic[],
) {
  try {
    return await fs.readDirectory(uri);
  } catch (error) {
    diagnostics.push({
      path: relativeTo(fs, uri, uri),
      message: `Could not list the directory: ${messageOf(error)}`,
      severity: 'warning',
      code: 'discovery/list-failed',
    });
    return [];
  }
}

async function isDirectory(fs: WorkspaceFileSystem, uri: UriLike): Promise<boolean> {
  try {
    return (await fs.stat(uri)).type === 'directory';
  } catch {
    return false;
  }
}

function relativeTo(fs: WorkspaceFileSystem, rootUri: UriLike, uri: UriLike): string {
  const rootPath = normalizePath(rootUri.path);
  const path = normalizePath(uri.path);
  if (path === rootPath) {
    return '.';
  }
  if (path.startsWith(`${rootPath}/`)) {
    return path.slice(rootPath.length + 1);
  }
  return path;
}

function isContained(fs: WorkspaceFileSystem, rootUri: UriLike, uri: UriLike): boolean {
  const relative = relativeTo(fs, rootUri, uri);
  return (
    relative !== '' &&
    relative !== '..' &&
    !relative.startsWith('../') &&
    !relative.startsWith('/') &&
    !relative.split('/').includes('..')
  );
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '');
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown filesystem error.';
}
