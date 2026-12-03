import type { CodeFlowSource } from '../../shared/codeflow';
import type { CodeFlowState } from './state';
import { highlightSource } from './highlightSource';

export function ProjectPreview({
  state,
  onClose,
  onOpenEditor,
  onSelectCaller,
  onBindManual,
  onExploreManual,
  onRemoveManual,
  canBindManual = false,
}: {
  state: CodeFlowState;
  onClose(): void;
  onOpenEditor(): void;
  onSelectCaller(uri: string, line: number, character: number): void;
  onBindManual?(): void;
  onExploreManual?(
    workspaceId: string,
    uri: string,
    line: number,
    character: number,
  ): void;
  onRemoveManual?(id: string): void;
  canBindManual?: boolean;
}) {
  const project = state.project;
  const symbol = project.selectedSymbolId
    ? project.symbols.find((entry) => entry.id === project.selectedSymbolId)
    : undefined;
  const source = project.preview;
  if (
    !project.selectedFile &&
    !source &&
    !project.callers &&
    !project.references &&
    project.manualRelations.length === 0 &&
    !canBindManual
  ) {
    return null;
  }
  return (
    <section className="cf-preview" aria-label="Source preview">
      <header className="cf-preview-head">
        <div className="cf-details-title">
          <h2>{symbol?.qualifiedName ?? project.selectedFile?.relativePath}</h2>
          <p>
            {project.selectedFile?.relativePath}
            {symbol?.ownerName ? ` · ${symbol.ownerName}` : ''}
          </p>
        </div>
        <div className="cf-details-actions">
          <button type="button" className="btn" onClick={onOpenEditor}>
            Open in Editor
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Close preview"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>
      {project.previewLoading ? (
        <p className="cf-panel-state">Loading source preview…</p>
      ) : null}
      {source ? <PreviewSource source={source} /> : null}
      {project.callers ? (
        <section className="cf-preview-section" aria-label="Callers">
          <h3>Callers</h3>
          {project.callers.callers.length === 0 ? (
            <p className="cf-panel-state">
              {project.callers.message ?? 'No callers were returned by the provider.'}
            </p>
          ) : (
            <ul className="cf-calls">
              {project.callers.callers.map((caller) => (
                <li key={caller.node.id}>
                  <button
                    type="button"
                    className="cf-call"
                    onClick={() => {
                      const site = caller.callSites[0];
                      onSelectCaller(
                        caller.node.uri,
                        site?.startLine ?? caller.node.selectionRange.startLine,
                        site?.startCharacter ?? caller.node.selectionRange.startCharacter,
                      );
                    }}
                  >
                    <span className="cf-call-name">{caller.node.name}</span>
                    <span className="cf-call-owner">
                      {caller.node.ownerName ?? caller.node.relativePath}
                    </span>
                    <span className="cf-call-kind">caller</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      {project.manualRelations.length > 0 || canBindManual ? (
        <section className="cf-preview-section" aria-label="Manual relationships">
          <h3>Manual relationships</h3>
          {canBindManual ? (
            <button type="button" className="btn" onClick={onBindManual}>
              Bind Manual Relationship
            </button>
          ) : null}
          <ul className="cf-reference-list">
            {project.manualRelations.map((relationship) => (
              <li key={relationship.id}>
                <div className="cf-call">
                  <span className="cf-call-name">
                    {relationship.from.name} → {relationship.to.name}
                  </span>
                  <span className="cf-call-kind">manual</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      onExploreManual?.(
                        relationship.to.workspaceId,
                        relationship.to.uri,
                        relationship.to.selectionRange.startLine,
                        relationship.to.selectionRange.startCharacter,
                      )
                    }
                  >
                    Explore target
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onRemoveManual?.(relationship.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="cf-context-note">
            Manual relationships are session-scoped navigation aids, not runtime
            calls or automatic endpoint resolution.
          </p>
        </section>
      ) : null}
      {project.references ? (
        <section className="cf-preview-section" aria-label="References">
          <h3>References</h3>
          {project.references.references.length === 0 ? (
            <p className="cf-panel-state">
              {project.references.message ?? 'No references were returned.'}
            </p>
          ) : (
            <ul className="cf-reference-list">
              {project.references.references.map((reference, index) => (
                <li key={`${reference.uri}:${reference.range.startLine}:${index}`}>
                  <button
                    type="button"
                    className="cf-call"
                    onClick={() =>
                      onSelectCaller(
                        reference.uri,
                        reference.selectionRange.startLine,
                        reference.selectionRange.startCharacter,
                      )
                    }
                  >
                    <span className="cf-call-name">{reference.relativePath}</span>
                    <span className="cf-call-sites">
                      line {reference.selectionRange.startLine + 1}
                    </span>
                    <span className="cf-call-kind">reference</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </section>
  );
}

function PreviewSource({ source }: { source: CodeFlowSource }) {
  if (source.unavailable) {
    return (
      <div className="cf-panel-state cf-panel-error" role="alert">
        <p>{source.unavailable}</p>
        <p>Use Open in Editor to read the symbol at its current location.</p>
      </div>
    );
  }
  const highlighted = highlightSource(source.text, source.language);
  const lineCount = source.text.split(/\r?\n/).length;
  return (
    <div className="cf-source cf-preview-source" aria-label="Preview source code">
      <pre className="cf-line-numbers" aria-hidden="true">
        {Array.from({ length: lineCount }, (_, index) => (
          <span key={index}>{source.startLine + index}</span>
        ))}
      </pre>
      <pre className="cf-source-code">
        <code
          className={`hljs language-${source.language}`}
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </pre>
    </div>
  );
}
