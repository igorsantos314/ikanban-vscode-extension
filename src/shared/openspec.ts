export type OpenSpecReviewState =
  | 'not-reviewed'
  | 'reviewed'
  | 'needs-revision'
  | 'content-updated';

export type OpenSpecDeltaOperation = 'ADDED' | 'MODIFIED' | 'REMOVED' | 'RENAMED';

export type OpenSpecArtifactKind = 'proposal' | 'design' | 'tasks' | 'delta' | 'custom';

export interface OpenSpecLineRange {
  startLine: number;
  endLine: number;
}

export interface OpenSpecSourceRef {
  path: string;
  range?: OpenSpecLineRange;
}

export interface OpenSpecInline {
  text: string;
  strong?: boolean;
  emphasis?: boolean;
  code?: boolean;
  link?: string;
}

export interface OpenSpecListItem {
  text: string;
  inlines: OpenSpecInline[];
  checked: boolean | null;
  blocks: OpenSpecBlock[];
  line: number;
}

export interface OpenSpecBlock {
  kind: 'heading' | 'paragraph' | 'list' | 'code' | 'blockquote' | 'table' | 'rule';
  text: string;
  inlines?: OpenSpecInline[];
  level?: number;
  ordered?: boolean;
  items?: OpenSpecListItem[];
  lang?: string;
  header?: string[];
  rows?: string[][];
  children?: OpenSpecBlock[];
  line: number;
}

export interface OpenSpecSection {
  title: string;
  level: number;
  line: number;
  blocks: OpenSpecBlock[];
  children: OpenSpecSection[];
}

export interface OpenSpecDiagnostic {
  path: string;
  message: string;
  line?: number;
  severity: 'warning' | 'error';
  code: string;
}

export interface OpenSpecScenarioStep {
  keyword: 'GIVEN' | 'WHEN' | 'THEN' | 'AND' | 'BUT';
  text: string;
}

export interface OpenSpecScenarioSummary {
  key: string;
  title: string;
  line: number;
  stepCount: number;
  review: OpenSpecReviewState;
  contentHash: string;
  source: OpenSpecSourceRef;
}

export interface OpenSpecScenarioDetail extends OpenSpecScenarioSummary {
  steps: OpenSpecScenarioStep[];
  blocks: OpenSpecBlock[];
  raw: string;
}

export interface OpenSpecRequirementSummary {
  key: string;
  title: string;
  line: number;
  scenarioCount: number;
  review: OpenSpecReviewState;
  contentHash: string;
  source: OpenSpecSourceRef;
}

export interface OpenSpecRequirementDetail extends OpenSpecRequirementSummary {
  body: string;
  blocks: OpenSpecBlock[];
  scenarios: OpenSpecScenarioDetail[];
  raw: string;
  capabilityPath: string;
  capabilityName: string;
  changeName?: string;
}

export interface OpenSpecCapabilitySummary {
  path: string;
  name: string;
  title: string;
  purpose: string;
  requirementCount: number;
  scenarioCount: number;
  requirements: OpenSpecRequirementSummary[];
  source: OpenSpecSourceRef;
}

export interface OpenSpecCapabilityDetail extends OpenSpecCapabilitySummary {
  purposeBlocks: OpenSpecBlock[];
  requirements: OpenSpecRequirementDetail[];
  documentBlocks: OpenSpecBlock[];
}

export interface OpenSpecTask {
  text: string;
  completed: boolean;
  line: number;
  subtasks: OpenSpecTask[];
}

export interface OpenSpecTaskGroup {
  title: string;
  line: number;
  tasks: OpenSpecTask[];
  total: number;
  completed: number;
}

export interface OpenSpecTaskDocument {
  groups: OpenSpecTaskGroup[];
  total: number;
  completed: number;
  pending: number;
}

export interface OpenSpecDeltaRequirement {
  key: string;
  operation: OpenSpecDeltaOperation;
  title: string;
  previousTitle?: string;
  blocks: OpenSpecBlock[];
  scenarios: OpenSpecScenarioDetail[];
  raw: string;
  source: OpenSpecSourceRef;
}

export interface OpenSpecDeltaCapability {
  path: string;
  name: string;
  requirements: OpenSpecDeltaRequirement[];
}

export interface OpenSpecArtifactDetail {
  name: string;
  kind: OpenSpecArtifactKind;
  path: string;
  blocks: OpenSpecBlock[];
  sections: OpenSpecSection[];
  text: string;
}

export interface OpenSpecChangeSummary {
  name: string;
  title: string;
  path: string;
  active: boolean;
  archivedAt?: string;
  artifactKinds: string[];
  capabilities: string[];
  requirementCounts: Record<OpenSpecDeltaOperation, number>;
  taskTotal: number;
  taskCompleted: number;
  taskProgress: number;
  source: OpenSpecSourceRef;
}

export interface OpenSpecChangeDetail extends OpenSpecChangeSummary {
  proposal?: OpenSpecArtifactDetail;
  design?: OpenSpecArtifactDetail;
  tasks?: OpenSpecTaskDocument;
  deltas: OpenSpecDeltaCapability[];
  artifacts: OpenSpecArtifactDetail[];
}

export interface OpenSpecProjectCounts {
  capabilities: number;
  requirements: number;
  scenarios: number;
  activeChanges: number;
  archivedChanges: number;
  parsingWarnings: number;
}

export interface OpenSpecSearchEntry {
  key: string;
  kind: 'capability' | 'requirement' | 'scenario' | 'change' | 'artifact' | 'delta-requirement' | 'config';
  title: string;
  context: string;
  text: string;
  path: string;
  capabilityPath?: string;
  changeName?: string;
  changeActive?: boolean;
  operation?: OpenSpecDeltaOperation;
  contentHash?: string;
  reviewable: boolean;
}

export interface OpenSpecIndex {
  found: boolean;
  rootName: string;
  rootUri: string;
  counts: OpenSpecProjectCounts;
  capabilities: OpenSpecCapabilitySummary[];
  activeChanges: OpenSpecChangeSummary[];
  archivedChanges: OpenSpecChangeSummary[];
  config?: { path: string };
  diagnostics: OpenSpecDiagnostic[];
  search: OpenSpecSearchEntry[];
}

export interface OpenSpecProjectModel {
  index: OpenSpecIndex;
  capabilities: Map<string, OpenSpecCapabilityDetail>;
  changes: Map<string, OpenSpecChangeDetail>;
  elements: Map<string, OpenSpecElementDetail>;
  reviews: Map<string, OpenSpecReviewRecord>;
}

export interface OpenSpecReviewRecord {
  workspace: string;
  document: string;
  elementKey: string;
  kind: 'requirement' | 'scenario';
  state: OpenSpecReviewState;
  contentHash: string;
  reviewedAt: string;
  note?: string;
  previousNote?: string;
}

export interface OpenSpecReviewUpdate {
  document: string;
  elementKey: string;
  kind: 'requirement' | 'scenario';
  state: OpenSpecReviewState;
  note?: string;
}

export interface OpenSpecReviewProgress {
  reviewed: number;
  total: number;
  needsRevision: number;
  contentUpdated: number;
  percent: number;
}

export type OpenSpecComparisonStatus = 'ok' | 'missing' | 'ambiguous' | 'unavailable';

export interface OpenSpecTextDiff {
  kind: 'added' | 'removed' | 'modified' | 'unchanged';
  text: string;
  currentText?: string;
  proposedText?: string;
}

export interface OpenSpecScenarioDiff {
  kind: 'added' | 'removed' | 'modified' | 'unchanged';
  title: string;
  currentText?: string;
  proposedText?: string;
}

export interface OpenSpecComparison {
  status: OpenSpecComparisonStatus;
  message?: string;
  capabilityPath: string;
  requirementKey: string;
  current?: OpenSpecRequirementDetail;
  proposed?: OpenSpecDeltaRequirement;
  texts: OpenSpecTextDiff[];
  scenarios: OpenSpecScenarioDiff[];
}

export interface OpenSpecConfigDetail {
  path: string;
  text: string;
  values?: unknown;
  error?: string;
}

export interface OpenSpecElementDetail {
  key: string;
  kind:
    | 'capability'
    | 'requirement'
    | 'scenario'
    | 'change'
    | 'artifact'
    | 'delta-requirement'
    | 'config';
  title: string;
  identifier: string;
  breadcrumb: string[];
  source: OpenSpecSourceRef;
  review: OpenSpecReviewState;
  reviewable: boolean;
  contentHash?: string;
  documentBlocks?: OpenSpecBlock[];
  capability?: OpenSpecCapabilityDetail;
  requirement?: OpenSpecRequirementDetail;
  scenario?: OpenSpecScenarioDetail;
  change?: OpenSpecChangeDetail;
  artifact?: OpenSpecArtifactDetail;
  delta?: OpenSpecDeltaRequirement;
  config?: OpenSpecConfigDetail;
  deltaOperation?: OpenSpecDeltaOperation;
  changeName?: string;
}

export interface OpenSpecTreeNode {
  id: string;
  label: string;
  kind:
    | 'group'
    | 'capability'
    | 'requirement'
    | 'scenario'
    | 'change'
    | 'artifact'
    | 'delta-capability'
    | 'delta-requirement'
    | 'config';
  identifier?: string;
  children: OpenSpecTreeNode[];
  icon: string;
  status?: string;
}

export function emptyOpenSpecIndex(rootName = ''): OpenSpecIndex {
  return {
    found: false,
    rootName,
    rootUri: '',
    counts: {
      capabilities: 0,
      requirements: 0,
      scenarios: 0,
      activeChanges: 0,
      archivedChanges: 0,
      parsingWarnings: 0,
    },
    capabilities: [],
    activeChanges: [],
    archivedChanges: [],
    diagnostics: [],
    search: [],
  };
}

export function emptyTaskDocument(): OpenSpecTaskDocument {
  return { groups: [], total: 0, completed: 0, pending: 0 };
}

export function reviewProgress(states: readonly OpenSpecReviewState[]): OpenSpecReviewProgress {
  const total = states.length;
  const reviewed = states.filter((state) => state === 'reviewed').length;
  return {
    reviewed,
    total,
    needsRevision: states.filter((state) => state === 'needs-revision').length,
    contentUpdated: states.filter((state) => state === 'content-updated').length,
    percent: total === 0 ? 0 : Math.round((reviewed / total) * 100),
  };
}
