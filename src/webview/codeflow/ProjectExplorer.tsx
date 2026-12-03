import type {
  CodeFlowDirectoryEntry,
  CodeFlowDocumentSymbol,
  CodeFlowFileSearchResult,
} from '../../shared/codeflow';
import {
  directoryKey,
  type CodeFlowSelectedFile,
  type CodeFlowState,
} from './state';

export function ProjectExplorer({
  state,
  onSelectWorkspace,
  onToggleDirectory,
  onRefreshDirectory,
  onSearchInput,
  onSelectFile,
  onSelectSymbol,
  onExploreSymbol,
  onFindCallers,
  onFindReferences,
  onOpenLocation,
  onSelectRecent,
}: {
  state: CodeFlowState;
  onSelectWorkspace(workspaceId: string): void;
  onToggleDirectory(key: string): void;
  onRefreshDirectory(key: string): void;
  onSearchInput(query: string): void;
  onSelectFile(file: CodeFlowSelectedFile): void;
  onSelectSymbol(symbol: CodeFlowDocumentSymbol): void;
  onExploreSymbol(symbol: CodeFlowDocumentSymbol): void;
  onFindCallers(symbol: CodeFlowDocumentSymbol): void;
  onFindReferences(symbol: CodeFlowDocumentSymbol): void;
  onOpenLocation(uri: string, range: CodeFlowDocumentSymbol['range']): void;
  onSelectRecent(entry: { uri: string; relativePath: string; name: string }): void;
}) {
  const project = state.project;
  const workspaceId = project.activeWorkspaceId;
  const rootKey = workspaceId ? directoryKey(workspaceId, '') : '';
  const selectedSymbol = project.selectedSymbolId
    ? project.symbols.find((symbol) => symbol.id === project.selectedSymbolId)
    : undefined;

  return (
    <aside className="cf-project" aria-label="Project and symbols">
      <details className="cf-project-section" open>
        <summary className="cf-project-head">
          <h2>Files</h2>
        </summary>
        <div className="cf-project-head">
          {project.workspaces.length > 1 ? (
            <select
              aria-label="Active project"
              className="cf-project-select"
              value={workspaceId ?? ''}
              onChange={(event) => onSelectWorkspace(event.target.value)}
            >
              {project.workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="cf-project-workspace">
              {project.workspaces[0]?.name ?? 'No workspace'}
            </span>
          )}
        </div>
        <label className="cf-project-search">
          <span className="cf-visually-hidden">Search files</span>
          <input
            className="input"
            value={project.searchQuery}
            placeholder="Search files by name"
            aria-label="Search files"
            onChange={(event) => onSearchInput(event.target.value)}
          />
        </label>
        {project.searchStatus === 'loading' ? (
          <p className="cf-project-state">Searching files…</p>
        ) : null}
        {project.searchStatus === 'error' ? (
          <p className="cf-project-state cf-panel-error" role="alert">
            {project.searchError}
          </p>
        ) : null}
        {project.searchResults.length > 0 ? (
          <ul className="cf-project-results" aria-label="File search results">
            {project.searchResults.map((result) => (
              <li key={result.uri}>
                <button
                  type="button"
                  className="cf-project-file"
                  onClick={() => onSelectFile(fileFromSearch(result))}
                >
                  <FileIcon language={result.language} />
                  <span className="cf-project-name">{result.name}</span>
                  <span className="cf-project-path">{result.relativePath}</span>
                </button>
                {project.searchPartial ? (
                  <p className="cf-project-state">{project.searchPartial}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {project.searchStatus === 'ready' && project.searchResults.length === 0 ? (
          <p className="cf-project-state">No files matched.</p>
        ) : null}
        {workspaceId ? (
          <div className="cf-project-tree" role="tree" aria-label="Workspace files">
            {project.entries[rootKey] ? (
              <DirectoryChildren
                entries={project.entries[rootKey]!}
                project={project}
                onToggle={onToggleDirectory}
                onRefresh={onRefreshDirectory}
                onSelectFile={onSelectFile}
              />
            ) : (
              <p className="cf-project-state">Loading workspace files…</p>
            )}
          </div>
        ) : (
          <p className="cf-project-state">
            Open a workspace folder to browse files.
          </p>
        )}
      </details>

      <details className="cf-project-section cf-project-symbols" open>
        <summary className="cf-project-head">
          <h2>Symbols</h2>
          {project.selectedFile ? (
            <span className="cf-project-path">{project.selectedFile.relativePath}</span>
          ) : null}
        </summary>
        {!project.selectedFile ? (
          <p className="cf-project-state">Select a file to inspect its symbols.</p>
        ) : project.symbols.length === 0 ? (
          <p className="cf-project-state">
            No document symbols were returned for this file.
          </p>
        ) : (
          <ul className="cf-symbol-list" aria-label="Document symbols">
            {project.symbols.map((symbol) => (
              <li key={symbol.id}>
                <button
                  type="button"
                  className={`cf-symbol-row ${
                    project.selectedSymbolId === symbol.id ? 'cf-symbol-row-selected' : ''
                  }`}
                  style={{ paddingLeft: 8 + symbol.depth * 14 }}
                  aria-selected={project.selectedSymbolId === symbol.id}
                  onClick={() => onSelectSymbol(symbol)}
                >
                  <span className="cf-kind" aria-hidden="true">
                    {kindIcon(symbol.kind)}
                  </span>
                  <span className="cf-symbol-name">{symbol.name}</span>
                  {symbol.ownerName ? (
                    <span className="cf-symbol-owner">{symbol.ownerName}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}
        {selectedSymbol ? (
          <div className="cf-symbol-actions" role="group" aria-label="Symbol actions">
            <button
              type="button"
              className="btn"
              onClick={() => onExploreSymbol(selectedSymbol)}
            >
              Explore Calls
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onExploreSymbol(selectedSymbol)}
            >
              Explore From Here
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onFindCallers(selectedSymbol)}
            >
              Find Callers
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onFindReferences(selectedSymbol)}
            >
              Find References
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                onOpenLocation(selectedSymbol.uri, selectedSymbol.selectionRange)
              }
            >
              Open in Editor
            </button>
          </div>
        ) : null}
      </details>

      {project.recentEntries.length > 0 ? (
        <details className="cf-project-section" open>
          <summary className="cf-project-head">
            <h2>Recent entry points</h2>
          </summary>
          <ul className="cf-project-results" aria-label="Recent entry points">
            {project.recentEntries.map((entry) => (
              <li key={entry.uri}>
                <button
                  type="button"
                  className="cf-project-file"
                  onClick={() => onSelectRecent(entry)}
                >
                  <FileIcon language={entry.language} />
                  <span className="cf-project-name">{entry.name}</span>
                  <span className="cf-project-path">{entry.relativePath}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </aside>
  );
}

function DirectoryChildren({
  entries,
  project,
  onToggle,
  onRefresh,
  onSelectFile,
}: {
  entries: readonly CodeFlowDirectoryEntry[];
  project: CodeFlowState['project'];
  onToggle(key: string): void;
  onRefresh(key: string): void;
  onSelectFile(file: CodeFlowSelectedFile): void;
}) {
  return (
    <ul className="cf-project-list">
      {entries.map((entry) => {
        const key = directoryKey(project.activeWorkspaceId ?? '', entry.relativePath);
        if (entry.type === 'symlink') {
          return (
            <li key={key} className="cf-project-row cf-project-row-link">
              <span className="cf-project-caret" aria-hidden="true">
                ↗
              </span>
              <span className="cf-project-name">{entry.name}</span>
              <span className="cf-project-badge">link</span>
            </li>
          );
        }
        if (entry.type === 'directory') {
          const expanded = Boolean(project.expanded[key]);
          return (
            <li key={key}>
              <div className="cf-project-row">
                <button
                  type="button"
                  className="cf-project-toggle"
                  aria-label={`${expanded ? 'Collapse' : 'Expand'} ${entry.name}`}
                  aria-expanded={expanded}
                  onClick={() => onToggle(key)}
                >
                  {expanded ? '▾' : '▸'}
                </button>
                <button
                  type="button"
                  className="cf-project-name cf-project-name-button"
                  onClick={() => onToggle(key)}
                >
                  {entry.name}
                </button>
                <button
                  type="button"
                  className="cf-icon-button"
                  aria-label={`Refresh ${entry.name}`}
                  onClick={() => onRefresh(key)}
                >
                  ↻
                </button>
              </div>
              {expanded ? (
                project.loading[key] ? (
                  <p className="cf-project-state">Loading…</p>
                ) : project.entries[key] ? (
                  <DirectoryChildren
                    entries={project.entries[key]!}
                    project={project}
                    onToggle={onToggle}
                    onRefresh={onRefresh}
                    onSelectFile={onSelectFile}
                  />
                ) : (
                  <p className="cf-project-state">Directory has not been loaded.</p>
                )
              ) : null}
              {project.partial[key] ? (
                <p className="cf-project-state">{project.partial[key]}</p>
              ) : null}
            </li>
          );
        }
        const selected = project.selectedFile?.uri === entry.uri;
        return (
          <li key={key}>
            <button
              type="button"
              className={`cf-project-file ${selected ? 'cf-project-file-selected' : ''}`}
              onClick={() =>
                onSelectFile({
                  uri: entry.uri,
                  relativePath: entry.relativePath,
                  ...(entry.language ? { language: entry.language } : {}),
                })
              }
            >
              <FileIcon language={entry.language} />
              <span className="cf-project-name">{entry.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function FileIcon({ language }: { language?: string }) {
  return (
    <span className="cf-kind" aria-hidden="true">
      {language === 'dart'
        ? '◆'
        : language === 'typescript' || language === 'typescriptreact'
          ? 'TS'
          : language === 'javascript' || language === 'javascriptreact'
            ? 'JS'
            : '·'}
    </span>
  );
}

function kindIcon(kind: CodeFlowDocumentSymbol['kind']): string {
  switch (kind) {
    case 'class':
      return 'K';
    case 'interface':
      return 'I';
    case 'constructor':
      return 'C';
    case 'function':
      return 'ƒ';
    case 'method':
    case 'abstractMethod':
      return 'm';
    case 'field':
    case 'property':
      return 'f';
    default:
      return '•';
  }
}

function fileFromSearch(result: CodeFlowFileSearchResult): CodeFlowSelectedFile {
  return {
    uri: result.uri,
    relativePath: result.relativePath,
    ...(result.language ? { language: result.language } : {}),
  };
}


