import { useState } from 'react';
import type {
  OpenSpecArtifactDetail,
  OpenSpecCapabilityDetail,
  OpenSpecChangeDetail,
  OpenSpecComparison,
  OpenSpecConfigDetail,
  OpenSpecDeltaOperation,
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecRequirementDetail,
  OpenSpecReviewRecord,
  OpenSpecReviewState,
  OpenSpecScenarioDetail,
  OpenSpecSourceRef,
  OpenSpecTaskDocument,
} from '../../shared/openspec';
import { MarkdownBlocks } from './OpenSpecBlocks';
import { reviewProgress } from '../../shared/openspec';
import { artifactKey, displayName } from '../../shared/openspecDisplay';
import type { ExplorerState, ExplorerTab, ReadingMode } from './state';

export interface DetailsActions {
  onSelect(key: string): void;
  onOpenSource(source: OpenSpecSourceRef): void;
  onReview(
    element: OpenSpecElementDetail,
    state: 'not-reviewed' | 'reviewed' | 'needs-revision',
    note?: string,
  ): void;
  onCompare(capabilityPath: string, requirementKey: string): void;
  onTab(tab: ExplorerTab): void;
  onMode(mode: ReadingMode): void;
  onRefresh(): void;
  onNextPending(): void;
}

export function OpenSpecDetails({
  state,
  actions,
}: {
  state: ExplorerState;
  actions: DetailsActions;
}) {
  if (state.status === 'loading' || state.status === 'idle') {
    return <div className="os-details-state">Loading OpenSpec project…</div>;
  }
  if (state.status === 'error') {
    return (
      <div className="os-details-state">
        <h2>The OpenSpec project could not be loaded</h2>
        <p>{state.error}</p>
      </div>
    );
  }
  if (!state.index || !state.index.found) {
    return <NoOpenSpecState onRefresh={actions.onRefresh} />;
  }
  if (!state.selectedKey) {
    return <ProjectOverview index={state.index} reviews={state.reviews} />;
  }
  if (state.elementStatus === 'loading') {
    return <div className="os-details-state">Loading selected element…</div>;
  }
  if (state.elementStatus === 'missing') {
    return (
      <div className="os-details-state">
        <h2>Element no longer available</h2>
        <p>The selected element was removed or moved in the OpenSpec source.</p>
      </div>
    );
  }
  if (!state.element) {
    return <div className="os-details-state">Select an element to read it.</div>;
  }

  return (
    <article className="os-details">
      <Breadcrumb items={state.element.breadcrumb} />
      <ElementHeader element={state.element} actions={actions} />
      {state.element.reviewable ? (
        <ReviewControls element={state.element} record={state.reviews[state.element.key]} actions={actions} />
      ) : null}
      <ModeBar mode={state.mode} onMode={actions.onMode} element={state.element} actions={actions} />
      {state.compare ? (
        <ComparisonPanel comparison={state.compare} />
      ) : null}
      <ElementBody element={state.element} state={state} actions={actions} />
    </article>
  );
}

function NoOpenSpecState({ onRefresh }: { onRefresh(): void }) {
  return (
    <div className="os-details-state os-empty-state">
      <span className="os-empty-icon" aria-hidden="true">
        ▤
      </span>
      <h2>No OpenSpec project found</h2>
      <p>
        No <code>openspec</code> structure was found in the selected workspace. Create one
        outside iKanban, then refresh.
      </p>
      <button type="button" className="btn btn-primary" onClick={onRefresh}>
        Refresh
      </button>
    </div>
  );
}

function ProjectOverview({
  index,
  reviews,
}: {
  index: OpenSpecIndex;
  reviews: Record<string, OpenSpecReviewRecord>;
}) {
  const reviewable = index.search.filter((entry) => entry.reviewable);
  const pending = reviewable.filter((entry) => !reviews[entry.key]).length;
  return (
    <div className="os-overview">
      <h1 className="os-title">OpenSpec project</h1>
      <p className="os-subtitle">
        Current specifications, active changes and archived history from the local OpenSpec
        project.
      </p>
      <div className="os-metric-grid">
        <Metric label="Capabilities" value={index.counts.capabilities} />
        <Metric label="Requirements" value={index.counts.requirements} />
        <Metric label="Scenarios" value={index.counts.scenarios} />
        <Metric label="Active changes" value={index.counts.activeChanges} />
        <Metric label="Archived changes" value={index.counts.archivedChanges} />
        <Metric label="Pending review" value={pending} />
      </div>
      {index.diagnostics.length > 0 ? (
        <section className="os-section">
          <h2 className="os-section-title">Parsing warnings</h2>
          <ul className="os-diagnostic-list">
            {index.diagnostics.map((item, index) => (
              <li key={`${item.path}-${item.line ?? 0}-${index}`}>
                <code>{item.path}</code>
                {item.line ? `:${item.line}` : ''} — {item.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="os-metric">
      <span className="os-metric-value">{value}</span>
      <span className="os-metric-label">{label}</span>
    </div>
  );
}

function Breadcrumb({ items }: { items: readonly string[] }) {
  return (
    <nav className="os-breadcrumb" aria-label="Breadcrumb">
      {items.map((item, index) => (
        <span key={`${item}-${index}`}>
          {index > 0 ? <span aria-hidden="true"> / </span> : null}
          {item}
        </span>
      ))}
    </nav>
  );
}

function ElementHeader({
  element,
  actions,
}: {
  element: OpenSpecElementDetail;
  actions: DetailsActions;
}) {
  return (
    <header className="os-details-header">
      <div>
        <div className="os-header-meta">
          <span className="os-kind-label">{kindLabel(element.kind)}</span>
          {element.deltaOperation ? (
            <OperationBadge operation={element.deltaOperation} />
          ) : null}
          <ReviewBadge state={element.review} />
        </div>
        <h1 className="os-title">{element.title}</h1>
        <p className="os-identifier" title={element.identifier}>
          {element.identifier}
        </p>
      </div>
      <button
        type="button"
        className="btn"
        onClick={() => actions.onOpenSource(element.source)}
        title="Open the original Markdown file"
      >
        Open Source File
      </button>
    </header>
  );
}

function ModeBar({
  mode,
  onMode,
  element,
  actions,
}: {
  mode: ReadingMode;
  onMode(mode: ReadingMode): void;
  element: OpenSpecElementDetail;
  actions: DetailsActions;
}) {
  return (
    <div className="os-mode-bar" role="group" aria-label="Reading mode">
      {(
        [
          ['structured', 'Structured View'],
          ['document', 'Document View'],
          ['focus', 'Focus Mode'],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={`layout-option ${mode === value ? 'layout-option-active' : ''}`}
          aria-pressed={mode === value}
          onClick={() => onMode(value)}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        className="btn os-quiet-btn"
        onClick={() => actions.onOpenSource(element.source)}
      >
        Source
      </button>
    </div>
  );
}

function ElementBody({
  element,
  state,
  actions,
}: {
  element: OpenSpecElementDetail;
  state: ExplorerState;
  actions: DetailsActions;
}) {
  if (state.mode === 'document') {
    if (element.artifact) {
      return <MarkdownBlocks blocks={element.artifact.blocks} />;
    }
    if (element.documentBlocks) {
      return <MarkdownBlocks blocks={element.documentBlocks} />;
    }
  }
  switch (element.kind) {
    case 'capability':
      return element.capability ? (
        <CapabilityView capability={element.capability} actions={actions} state={state} />
      ) : null;
    case 'requirement':
      return element.requirement ? (
        <RequirementView requirement={element.requirement} actions={actions} />
      ) : null;
    case 'scenario':
      return element.scenario ? <ScenarioView scenario={element.scenario} /> : null;
    case 'change':
      return element.change ? (
        <ChangeView change={element.change} state={state} actions={actions} element={element} />
      ) : null;
    case 'artifact':
      return element.artifact ? (
        <ArtifactView artifact={element.artifact} />
      ) : null;
    case 'delta-requirement':
      return element.delta ? (
        <DeltaView
          delta={element.delta}
          changeName={element.changeName ?? ''}
          actions={actions}
        />
      ) : null;
    case 'config':
      return element.config ? <ConfigView config={element.config} /> : null;
    default:
      return null;
  }
}

function CapabilityView({
  capability,
  actions,
  state,
}: {
  capability: OpenSpecCapabilityDetail;
  actions: DetailsActions;
  state: ExplorerState;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const reviewEntries: Array<{ key: string; review: OpenSpecReviewState }> =
    capability.requirements.flatMap((requirement) => [
    {
      key: requirement.key,
      review:
        state.reviews[requirement.key]?.contentHash === requirement.contentHash
          ? state.reviews[requirement.key]?.state ?? requirement.review
          : state.reviews[requirement.key]
            ? 'content-updated'
            : requirement.review,
    },
    ...requirement.scenarios.map((scenario) => ({
      key: scenario.key,
      review:
        state.reviews[scenario.key]?.contentHash === scenario.contentHash
          ? state.reviews[scenario.key]?.state ?? scenario.review
          : state.reviews[scenario.key]
            ? 'content-updated'
            : scenario.review,
    })),
  ]);
  const progress = reviewProgress(reviewEntries.map((entry) => entry.review));
  return (
    <div className="os-capability">
      <div className="os-metric-grid os-metric-grid-compact">
        <Metric label="Requirements" value={capability.requirementCount} />
        <Metric label="Scenarios" value={capability.scenarioCount} />
        <Metric label="Review progress" value={progress.percent} />
      </div>
      {capability.purpose ? (
        <section className="os-section">
          <h2 className="os-section-title">Purpose</h2>
          <MarkdownBlocks blocks={capability.purposeBlocks} />
        </section>
      ) : null}
      <div className="os-requirement-toolbar">
        <h2 className="os-section-title">Requirements</h2>
        <button
          type="button"
          className="btn os-quiet-btn"
          onClick={() =>
            setExpanded(
              Object.fromEntries(
                capability.requirements.map((requirement) => [requirement.key, true]),
              ),
            )
          }
        >
          Expand all
        </button>
        <button
          type="button"
          className="btn os-quiet-btn"
          onClick={() => setExpanded({})}
        >
          Collapse all
        </button>
      </div>
      <div className="os-requirement-list">
        {capability.requirements.map((requirement) => (
          <RequirementCard
            key={requirement.key}
            requirement={requirement}
            open={expanded[requirement.key] === true}
            onToggle={() =>
              setExpanded((current) => ({
                ...current,
                [requirement.key]: !current[requirement.key],
              }))
            }
            actions={actions}
          />
        ))}
      </div>
    </div>
  );
}

function RequirementCard({
  requirement,
  open,
  onToggle,
  actions,
}: {
  requirement: OpenSpecRequirementDetail;
  open: boolean;
  onToggle(): void;
  actions: DetailsActions;
}) {
  return (
    <section className={`os-card ${open ? 'os-card-open' : ''}`}>
      <div className="os-card-header">
        <button type="button" className="os-card-title" onClick={onToggle}>
          <span aria-hidden="true">{open ? '▾' : '▸'}</span>
          <span>{requirement.title}</span>
        </button>
        <div className="os-card-actions">
          <span className="os-pill">{requirement.scenarioCount} scenarios</span>
          <ReviewBadge state={requirement.review} />
          <button
            type="button"
            className="icon-button"
            title="Open requirement"
            aria-label={`Open ${requirement.title}`}
            onClick={() => actions.onSelect(requirement.key)}
          >
            ↗
          </button>
        </div>
      </div>
      {open ? (
        <div className="os-card-body">
          <MarkdownBlocks blocks={requirement.blocks} highlightNormative />
          {requirement.scenarios.map((scenario, index) => (
            <ScenarioBlock
              key={scenario.key}
              scenario={scenario}
              index={index + 1}
              actions={actions}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function RequirementView({
  requirement,
  actions,
}: {
  requirement: OpenSpecRequirementDetail;
  actions: DetailsActions;
}) {
  return (
    <div className="os-requirement">
      <MarkdownBlocks blocks={requirement.blocks} highlightNormative />
      <h2 className="os-section-title">Scenarios</h2>
      {requirement.scenarios.map((scenario, index) => (
        <ScenarioBlock
          key={scenario.key}
          scenario={scenario}
          index={index + 1}
          actions={actions}
        />
      ))}
    </div>
  );
}

function ScenarioView({
  scenario,
}: {
  scenario: OpenSpecScenarioDetail;
}) {
  return (
    <div className="os-scenario-detail">
      <ScenarioSteps scenario={scenario} />
      <MarkdownBlocks blocks={scenario.blocks} />
    </div>
  );
}

function ScenarioBlock({
  scenario,
  index,
  actions,
}: {
  scenario: OpenSpecScenarioDetail;
  index: number;
  actions: DetailsActions;
}) {
  return (
    <section className="os-scenario">
      <div className="os-scenario-header">
        <span className="os-scenario-index">SCENARIO {String(index).padStart(2, '0')}</span>
        <h3 className="os-scenario-title">{scenario.title}</h3>
        <ReviewBadge state={scenario.review} />
        <button
          type="button"
          className="icon-button"
          aria-label={`Open ${scenario.title}`}
          title="Open scenario"
          onClick={() => actions.onSelect(scenario.key)}
        >
          ↗
        </button>
      </div>
      <ScenarioSteps scenario={scenario} />
      {scenario.steps.length === 0 ? <MarkdownBlocks blocks={scenario.blocks} /> : null}
    </section>
  );
}

function ScenarioSteps({ scenario }: { scenario: OpenSpecScenarioDetail }) {
  if (scenario.steps.length === 0) {
    return null;
  }
  return (
    <div className="os-scenario-steps">
      {scenario.steps.map((step, index) => (
        <div key={`${step.keyword}-${index}`} className={`os-step os-step-${step.keyword.toLowerCase()}`}>
          <span className="os-step-keyword">{step.keyword}</span>
          <span className="os-step-text">{step.text}</span>
        </div>
      ))}
    </div>
  );
}

function ChangeView({
  change,
  state,
  actions,
  element,
}: {
  change: OpenSpecChangeDetail;
  state: ExplorerState;
  actions: DetailsActions;
  element: OpenSpecElementDetail;
}) {
  const tabs: Array<[ExplorerTab, string]> = [
    ['overview', 'Overview'],
    ['proposal', 'Proposal'],
    ['specifications', 'Specifications'],
    ['design', 'Design'],
    ['tasks', 'Tasks'],
  ];
  const available = tabs.filter(([tab]) => tabAvailable(change, tab));
  return (
    <div className="os-change">
      <div className="os-change-metrics">
        <span className="os-pill">{change.capabilities.length} capabilities</span>
        <span className="os-pill">{Object.values(change.requirementCounts).reduce((a, b) => a + b, 0)} requirements</span>
        <span className="os-pill">Tasks {change.taskCompleted}/{change.taskTotal}</span>
        <span className="os-pill">Review {reviewPercent(change, state.reviews)}%</span>
        {change.archivedAt ? <span className="os-pill">Archived {change.archivedAt}</span> : null}
      </div>
      <div className="os-tabs" role="tablist" aria-label="Change sections">
        {available.map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={state.tab === tab}
            className={`os-tab ${state.tab === tab ? 'os-tab-active' : ''}`}
            onClick={() => actions.onTab(tab)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="os-tab-panel" role="tabpanel">
        {state.tab === 'overview' ? <ChangeOverview change={change} actions={actions} /> : null}
        {state.tab === 'proposal' ? (
          change.proposal ? <ArtifactSections artifact={change.proposal} /> : <Unavailable name="Proposal" />
        ) : null}
        {state.tab === 'specifications' ? (
          <DeltaSpecifications change={change} actions={actions} />
        ) : null}
        {state.tab === 'design' ? (
          change.design ? <ArtifactSections artifact={change.design} /> : <Unavailable name="Design" />
        ) : null}
        {state.tab === 'tasks' ? (
          change.tasks ? <TasksView tasks={change.tasks} /> : <Unavailable name="Tasks" />
        ) : null}
        {!tabs.some(([tab]) => tab === state.tab) && element.change ? (
          <Unavailable name={state.tab} />
        ) : null}
      </div>
    </div>
  );
}

function ChangeOverview({
  change,
  actions,
}: {
  change: OpenSpecChangeDetail;
  actions: DetailsActions;
}) {
  return (
    <div className="os-change-overview">
      <div className="os-metric-grid os-metric-grid-compact">
        {(['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED'] as const).map((operation) => (
          <Metric
            key={operation}
            label={operation.toLowerCase()}
            value={change.requirementCounts[operation]}
          />
        ))}
      </div>
      <section className="os-section">
        <h2 className="os-section-title">Affected capabilities</h2>
        <ul className="os-link-list">
          {change.capabilities.map((capability) => (
            <li key={capability}>
              <button
                type="button"
                className="os-text-link"
                onClick={() => actions.onSelect(`capability:${capability}`)}
              >
                {displayName(capability)}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="os-section">
        <h2 className="os-section-title">Available artifacts</h2>
        <ul className="os-link-list">
          {change.artifacts.map((artifact) => (
            <li key={`${artifact.path}-${artifact.name}`}>
              <button
                type="button"
                className="os-text-link"
                onClick={() => actions.onSelect(artifactKey(change.name, artifact.name))}
              >
                {artifact.name}
              </button>
              <code className="os-path">{artifact.path}</code>
            </li>
          ))}
        </ul>
      </section>
      {change.proposal ? (
        <section className="os-section">
          <h2 className="os-section-title">Change objective</h2>
          <ArtifactSections artifact={change.proposal} compact />
        </section>
      ) : null}
    </div>
  );
}

function DeltaSpecifications({
  change,
  actions,
}: {
  change: OpenSpecChangeDetail;
  actions: DetailsActions;
}) {
  return (
    <div className="os-deltas">
      {change.deltas.map((delta) => (
        <section key={delta.path} className="os-delta-capability">
          <h2 className="os-section-title">{delta.name || delta.path}</h2>
          {delta.requirements.map((requirement) => (
            <div key={requirement.key} className="os-delta-requirement">
              <div className="os-card-header">
                <button
                  type="button"
                  className="os-card-title"
                  onClick={() => actions.onSelect(requirement.key)}
                >
                  <span>{requirement.title}</span>
                </button>
                <OperationBadge operation={requirement.operation} />
                {requirement.operation === 'MODIFIED' || requirement.operation === 'RENAMED' ? (
                  <button
                    type="button"
                    className="btn os-quiet-btn"
                    onClick={() => actions.onCompare(delta.path, requirement.key)}
                  >
                    Compare with current specification
                  </button>
                ) : null}
              </div>
              {requirement.previousTitle ? (
                <p className="os-subtitle">From: {requirement.previousTitle}</p>
              ) : null}
              <MarkdownBlocks blocks={requirement.blocks} highlightNormative />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function DeltaView({
  delta,
  changeName,
  actions,
}: {
  delta: NonNullable<OpenSpecElementDetail['delta']>;
  changeName: string;
  actions: DetailsActions;
}) {
  return (
    <div className="os-delta-view">
      <div className="os-header-meta">
        <OperationBadge operation={delta.operation} />
        <span className="os-pill">{changeName}</span>
      </div>
      {delta.previousTitle ? <p className="os-subtitle">From: {delta.previousTitle}</p> : null}
      <MarkdownBlocks blocks={delta.blocks} highlightNormative />
      {delta.scenarios.map((scenario, index) => (
        <ScenarioBlock
          key={scenario.key}
          scenario={scenario}
          index={index + 1}
          actions={actions}
        />
      ))}
    </div>
  );
}

function ArtifactView({ artifact }: { artifact: OpenSpecArtifactDetail }) {
  if (artifact.kind === 'tasks') {
    return <div className="os-artifact">
      <ArtifactSections artifact={artifact} />
    </div>;
  }
  return <ArtifactSections artifact={artifact} />;
}

function ArtifactSections({
  artifact,
  compact = false,
}: {
  artifact: OpenSpecArtifactDetail;
  compact?: boolean;
}) {
  if (artifact.sections.length === 0) {
    return <MarkdownBlocks blocks={artifact.blocks} />;
  }
  return (
    <div className="os-artifact-sections">
      {artifact.sections.map((section, index) => (
        <section
          key={`${section.title}-${index}`}
          className={`os-design-section ${
            /decisions/i.test(section.title) ? 'os-design-decision' : ''
          } ${/alternatives/i.test(section.title) ? 'os-design-alternative' : ''}`}
        >
          {compact ? null : <h2 className="os-section-title">{section.title}</h2>}
          <MarkdownBlocks blocks={section.blocks} />
          {section.children.map((child, childIndex) => (
            <div key={`${child.title}-${childIndex}`} className="os-subsection">
              <h3 className="os-subsection-title">{child.title}</h3>
              <MarkdownBlocks blocks={child.blocks} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function TasksView({ tasks }: { tasks: OpenSpecTaskDocument }) {
  return (
    <div className="os-tasks">
      <div className="os-progress-summary">
        <span>
          {tasks.completed}/{tasks.total} complete
        </span>
        <span>{tasks.pending} pending</span>
      </div>
      {tasks.groups.map((group) => (
        <section key={`${group.title}-${group.line}`} className="os-task-group">
          <div className="os-task-group-header">
            <h2 className="os-section-title">{group.title}</h2>
            <span className="os-pill">
              {group.completed}/{group.total}
            </span>
          </div>
          <div className="os-progress" aria-label={`${group.title} progress`}>
            <div
              className="os-progress-bar"
              style={{
                width: `${group.total === 0 ? 0 : Math.round((group.completed / group.total) * 100)}%`,
              }}
            />
          </div>
          <TaskList tasks={group.tasks} />
        </section>
      ))}
    </div>
  );
}

function TaskList({ tasks }: { tasks: OpenSpecTaskDocument['groups'][number]['tasks'] }) {
  return (
    <ul className="os-task-list">
      {tasks.map((task, index) => (
        <li key={`${task.line}-${index}`} className="os-task">
          <span className={`os-task-check ${task.completed ? 'os-task-check-done' : ''}`} aria-hidden="true">
            {task.completed ? '✓' : '○'}
          </span>
          <span className={task.completed ? 'os-task-text-done' : ''}>{task.text}</span>
          {task.subtasks.length > 0 ? <TaskList tasks={task.subtasks} /> : null}
        </li>
      ))}
    </ul>
  );
}

function ComparisonPanel({ comparison }: { comparison: OpenSpecComparison }) {
  if (comparison.status !== 'ok') {
    return (
      <section className="os-comparison os-comparison-warning" role="status">
        <strong>Comparison unavailable.</strong> {comparison.message}
      </section>
    );
  }
  return (
    <section className="os-comparison">
      <h2 className="os-section-title">Compare with current specification</h2>
      <div className="os-compare-grid">
        <div className="os-compare-column">
          <h3>Current Specification</h3>
          <p className="os-compare-title">{comparison.current?.title}</p>
          <div className="os-diff">
            {comparison.texts.map((diff, index) => (
              <div key={index} className={`os-diff-line os-diff-${diff.kind}`}>
                {diff.kind === 'removed' ? '− ' : diff.kind === 'added' ? '+ ' : '  '}
                {diff.text}
              </div>
            ))}
          </div>
        </div>
        <div className="os-compare-column">
          <h3>Proposed Specification</h3>
          <p className="os-compare-title">{comparison.proposed?.title}</p>
          <ul className="os-diff-scenarios">
            {comparison.scenarios.map((scenario, index) => (
              <li key={`${scenario.title}-${index}`} className={`os-diff-${scenario.kind}`}>
                <strong>{scenario.kind.toUpperCase()}</strong> {scenario.title}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ReviewControls({
  element,
  record,
  actions,
}: {
  element: OpenSpecElementDetail;
  record?: OpenSpecReviewRecord;
  actions: DetailsActions;
}) {
  const [note, setNote] = useState(record?.note ?? '');
  return (
    <section className="os-review" aria-label="Review controls">
      <div className="os-review-head">
        <ReviewBadge state={element.review} />
        <span className="os-subtitle">
          Review is local and independent from implementation or test status.
        </span>
      </div>
      {record?.previousNote && record.contentHash !== element.contentHash ? (
        <p className="os-review-previous">
          Previous note: {record.previousNote}
        </p>
      ) : null}
      {element.review === 'content-updated' ? (
        <p className="os-review-warning">
          Content Updated — the source changed after this review.
        </p>
      ) : null}
      <label className="os-note-label">
        Review note
        <textarea
          className="os-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Optional note for this element"
          rows={2}
        />
      </label>
      <div className="os-review-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => actions.onReview(element, 'reviewed', note)}
        >
          Mark as reviewed
        </button>
        <button
          type="button"
          className="btn btn-warning"
          onClick={() => actions.onReview(element, 'needs-revision', note)}
        >
          Needs revision
        </button>
        <button
          type="button"
          className="btn os-quiet-btn"
          onClick={() => actions.onReview(element, 'not-reviewed')}
        >
          Clear review
        </button>
      </div>
    </section>
  );
}

function ReviewBadge({ state }: { state: OpenSpecReviewState }) {
  const labels: Record<OpenSpecReviewState, string> = {
    'not-reviewed': 'Not Reviewed',
    reviewed: 'Reviewed',
    'needs-revision': 'Needs Revision',
    'content-updated': 'Content Updated',
  };
  return (
    <span className={`os-review-badge os-review-${state}`}>
      <span aria-hidden="true">{reviewIcon(state)}</span> {labels[state]}
    </span>
  );
}

function OperationBadge({ operation }: { operation: OpenSpecDeltaOperation }) {
  return (
    <span className={`os-operation os-operation-${operation.toLowerCase()}`}>
      <span aria-hidden="true">{operationIcon(operation)}</span> {operation}
    </span>
  );
}

function ConfigView({ config }: { config: OpenSpecConfigDetail }) {
  const entries = flattenConfig(config.values);
  return (
    <div className="os-config">
      <p className="os-subtitle">
        Read-only OpenSpec project configuration discovered at <code>{config.path}</code>.
      </p>
      {config.error ? (
        <p className="os-review-warning" role="status">
          The configuration could not be parsed: {config.error}
        </p>
      ) : null}
      {entries.length > 0 ? (
        <section className="os-section">
          <h2 className="os-section-title">Settings</h2>
          <dl className="os-config-list">
            {entries.map(([key, value]) => (
              <div key={key} className="os-config-row">
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      <section className="os-section">
        <h2 className="os-section-title">Raw configuration</h2>
        <pre className="os-block-code">
          <code>{config.text}</code>
        </pre>
      </section>
    </div>
  );
}

function flattenConfig(value: unknown, prefix = ''): Array<[string, string]> {
  if (value === null || value === undefined) {
    return prefix ? [[prefix, '—']] : [];
  }
  if (Array.isArray(value)) {
    return [[prefix || 'value', value.map((entry) => String(entry)).join(', ')]];
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) =>
      flattenConfig(entry, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [[prefix || 'value', String(value)]];
}

function Unavailable({ name }: { name: string }) {  return <p className="os-unavailable">{name} is not available for this change.</p>;
}

function kindLabel(kind: OpenSpecElementDetail['kind']): string {
  switch (kind) {
    case 'capability':
      return 'Capability';
    case 'requirement':
      return 'Requirement';
    case 'scenario':
      return 'Scenario';
    case 'change':
      return 'Change';
    case 'artifact':
      return 'Artifact';
    case 'delta-requirement':
      return 'Delta requirement';
    case 'config':
      return 'Project configuration';
  }
}

function reviewIcon(state: OpenSpecReviewState): string {
  switch (state) {
    case 'reviewed':
      return '✓';
    case 'needs-revision':
      return '!';
    case 'content-updated':
      return '↻';
    default:
      return '○';
  }
}

function operationIcon(operation: OpenSpecDeltaOperation): string {
  switch (operation) {
    case 'ADDED':
      return '+';
    case 'REMOVED':
      return '−';
    case 'RENAMED':
      return '↔';
    default:
      return '~';
  }
}

function tabAvailable(change: OpenSpecChangeDetail, tab: ExplorerTab): boolean {
  if (tab === 'overview' || tab === 'specifications') {
    return true;
  }
  if (tab === 'proposal') {
    return change.proposal !== undefined;
  }
  if (tab === 'design') {
    return change.design !== undefined;
  }
  return change.tasks !== undefined;
}

function reviewPercent(
  change: OpenSpecChangeDetail,
  reviews: Record<string, OpenSpecReviewRecord>,
): number {
  const keys = change.deltas.flatMap((delta) =>
    delta.requirements.flatMap((requirement) => [
      requirement.key,
      ...requirement.scenarios.map((scenario) => scenario.key),
    ]),
  );
  if (keys.length === 0) {
    return 0;
  }
  return Math.round((keys.filter((key) => reviews[key]?.state === 'reviewed').length / keys.length) * 100);
}
