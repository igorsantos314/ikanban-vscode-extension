import type {
  OpenSpecArtifactDetail,
  OpenSpecCapabilityDetail,
  OpenSpecCapabilitySummary,
  OpenSpecChangeDetail,
  OpenSpecChangeSummary,
  OpenSpecDeltaCapability,
  OpenSpecDeltaRequirement,
  OpenSpecDiagnostic,
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecProjectModel,
  OpenSpecRequirementDetail,
  OpenSpecReviewRecord,
  OpenSpecReviewState,
  OpenSpecScenarioDetail,
  OpenSpecSearchEntry,
} from '../../shared/openspec';
import {
  artifactKey,
  capabilityKey,
  changeKey,
  displayName,
} from '../../shared/openspecDisplay';
import { parse as parseYaml } from 'yaml';
import type { OpenSpecScan } from './scanner';
import type { OpenSpecFile } from './scanner';
import { OpenSpecParseCache } from './parseCache';
import {
  buildChangeDetails,
  parseArtifactDocument,
  parseCapabilityDocument,
  parseDeltaDocument,
  parseTasksDocument,
} from './semantics';

export function buildOpenSpecProject(
  scan: OpenSpecScan,
  cache: OpenSpecParseCache = new OpenSpecParseCache(),
): OpenSpecProjectModel {
  const diagnostics: OpenSpecDiagnostic[] = [...scan.diagnostics];
  const capabilities = new Map<string, OpenSpecCapabilityDetail>();
  const changes = new Map<string, OpenSpecChangeDetail>();
  const elements = new Map<string, OpenSpecElementDetail>();

  for (const file of scan.specifications) {
    const capabilityPath = capabilityPathFromSpec(file.relativePath);
    if (!capabilityPath) {
      diagnostics.push({
        path: file.relativePath,
        message: 'The specification file is outside a capability directory.',
        severity: 'warning',
        code: 'discovery/invalid-capability-path',
      });
      continue;
    }
    const parsed = cache.get(file.relativePath, file.text, () =>
      parseCapabilityDocument(file.relativePath, capabilityPath, file.text),
    );
    diagnostics.push(...parsed.diagnostics);
    capabilities.set(capabilityPath, parsed.capability);
  }

  for (const changeFiles of [...scan.changes, ...scan.archivedChanges]) {
    const artifacts: OpenSpecArtifactDetail[] = [];
    const deltas: OpenSpecDeltaCapability[] = [];
    let proposal: OpenSpecArtifactDetail | undefined;
    let design: OpenSpecArtifactDetail | undefined;
    let tasks;
    for (const file of changeFiles.files) {
      const relativeInChange = file.relativePath.slice(changeFiles.path.length + 1);
      if (relativeInChange === 'proposal.md') {
        proposal = cache.get(file.relativePath, file.text, () =>
          parseArtifactDocument(file.relativePath, 'proposal', 'Proposal', file.text),
        );
        artifacts.push(proposal);
      } else if (relativeInChange === 'design.md') {
        design = cache.get(file.relativePath, file.text, () =>
          parseArtifactDocument(file.relativePath, 'design', 'Design', file.text),
        );
        artifacts.push(design);
      } else if (relativeInChange === 'tasks.md') {
        tasks = cache.get(file.relativePath, file.text, () =>
          parseTasksDocument(file.text),
        );
        artifacts.push(
          cache.get(`${file.relativePath}:artifact`, file.text, () =>
            parseArtifactDocument(file.relativePath, 'tasks', 'Tasks', file.text),
          ),
        );
      } else if (relativeInChange.startsWith('specs/') && relativeInChange.endsWith('/spec.md')) {
        const capabilityPath = relativeInChange.slice('specs/'.length, -'/spec.md'.length);
        const parsed = cache.get(file.relativePath, file.text, () =>
          parseDeltaDocument(file.relativePath, changeFiles.name, capabilityPath, file.text),
        );
        diagnostics.push(...parsed.diagnostics);
        deltas.push(parsed.capability);
        artifacts.push(
          cache.get(`${file.relativePath}:artifact`, file.text, () =>
            parseArtifactDocument(
              file.relativePath,
              'delta',
              displayName(capabilityPath),
              file.text,
            ),
          ),
        );
      } else if (relativeInChange.endsWith('.md')) {
        const name = displayName(relativeInChange.replace(/\.md$/, ''));
        const artifact = cache.get(file.relativePath, file.text, () =>
          parseArtifactDocument(file.relativePath, 'custom', name, file.text),
        );
        artifacts.push(artifact);
      }
    }
    const change = buildChangeDetails({
      name: changeFiles.name,
      path: changeFiles.path,
      active: changeFiles.active,
      ...(changeFiles.archivedAt ? { archivedAt: changeFiles.archivedAt } : {}),
      ...(proposal ? { proposal } : {}),
      ...(design ? { design } : {}),
      ...(tasks ? { tasks } : {}),
      deltas,
      artifacts,
    });
    changes.set(changeFiles.name, change);
  }

  for (const capability of capabilities.values()) {
    elements.set(capabilityKey(capability.path), capabilityElement(capability));
    for (const requirement of capability.requirements) {
      elements.set(requirement.key, requirementElement(capability, requirement));
      for (const scenario of requirement.scenarios) {
        elements.set(scenario.key, scenarioElement(capability, requirement, scenario));
      }
    }
  }

  for (const change of changes.values()) {
    elements.set(changeKey(change.name), changeElement(change));
    for (const artifact of change.artifacts) {
      const key = artifactKey(change.name, artifact.name);
      elements.set(key, artifactElement(change, artifact, key));
    }
    for (const delta of change.deltas) {
      for (const requirement of delta.requirements) {
        elements.set(
          requirement.key,
          deltaRequirementElement(change, delta.path, requirement),
        );
      }
    }
  }

  if (scan.config) {
    elements.set('config', configElement(scan.config));
  }

  const index = buildIndex(scan, [...capabilities.values()], [...changes.values()], diagnostics);
  return { index, capabilities, changes, elements, reviews: new Map() };
}

export function applyReviews(
  model: OpenSpecProjectModel,
  records: readonly OpenSpecReviewRecord[],
): void {
  model.reviews = new Map(records.map((record) => [record.elementKey, record]));
  for (const capability of model.capabilities.values()) {
    for (const requirement of capability.requirements) {
      requirement.review = reviewStateFor(requirement.key, requirement.contentHash, model.reviews);
      for (const scenario of requirement.scenarios) {
        scenario.review = reviewStateFor(scenario.key, scenario.contentHash, model.reviews);
      }
    }
  }
  // Rebuild summary-level reviews from the authoritative detail models.
  syncIndexReviews(model);
}

export function reviewStateFor(
  key: string,
  contentHash: string,
  records: ReadonlyMap<string, OpenSpecReviewRecord>,
): OpenSpecReviewState {
  const record = records.get(key);
  if (!record) {
    return 'not-reviewed';
  }
  if (record.state === 'not-reviewed') {
    return 'not-reviewed';
  }
  return record.contentHash === contentHash ? record.state : 'content-updated';
}

function syncIndexReviews(model: OpenSpecProjectModel): void {
  const capabilityByPath = model.capabilities;
  for (const capability of model.index.capabilities) {
    const detail = capabilityByPath.get(capability.path);
    if (!detail) {
      continue;
    }
    for (const requirement of capability.requirements) {
      const full = detail.requirements.find((item) => item.key === requirement.key);
      if (full) {
        requirement.review = full.review;
      }
    }
  }
}

function buildIndex(
  scan: OpenSpecScan,
  capabilities: OpenSpecCapabilityDetail[],
  changes: OpenSpecChangeDetail[],
  diagnostics: OpenSpecDiagnostic[],
): OpenSpecIndex {
  const activeChanges = changes.filter((change) => change.active).map(toChangeSummary);
  const archivedChanges = changes.filter((change) => !change.active).map(toChangeSummary);
  const search: OpenSpecSearchEntry[] = [];
  let requirementCount = 0;
  let scenarioCount = 0;

  for (const capability of capabilities) {
    requirementCount += capability.requirements.length;
    scenarioCount += capability.scenarioCount;
    search.push({
      key: capabilityKey(capability.path),
      kind: 'capability',
      title: capability.title,
      context: 'Specifications',
      text: capability.purpose,
      path: capability.source.path,
      capabilityPath: capability.path,
      reviewable: false,
    });
    for (const requirement of capability.requirements) {
      search.push({
        key: requirement.key,
        kind: 'requirement',
        title: requirement.title,
        context: capability.title,
        text: requirement.body,
        path: requirement.source.path,
        capabilityPath: capability.path,
        contentHash: requirement.contentHash,
        reviewable: true,
      });
      for (const scenario of requirement.scenarios) {
        search.push({
          key: scenario.key,
          kind: 'scenario',
          title: scenario.title,
          context: `${capability.title} / ${requirement.title}`,
          text: scenario.raw,
          path: scenario.source.path,
          capabilityPath: capability.path,
          contentHash: scenario.contentHash,
          reviewable: true,
        });
      }
    }
  }

  for (const change of changes) {
    search.push({      key: changeKey(change.name),
      kind: 'change',
      title: change.title,
      context: change.active ? 'Active Changes' : 'Archived Changes',
      text: [
        ...change.deltas.flatMap((delta) =>
          delta.requirements.map((requirement) => requirement.raw),
        ),
        change.proposal?.text ?? '',
        change.design?.text ?? '',
        change.tasks?.groups.map((group) => group.title).join(' ') ?? '',
      ].join('\n'),
      path: change.path,
      changeName: change.name,
      changeActive: change.active,
      reviewable: false,
    });
    for (const artifact of change.artifacts) {
      search.push({
        key: artifactKey(change.name, artifact.name),
        kind: 'artifact',
        title: artifact.name,
        context: change.title,
        text: artifact.text,
        path: artifact.path,
        changeName: change.name,
        changeActive: change.active,
        reviewable: false,
      });
    }
    for (const delta of change.deltas) {
      for (const requirement of delta.requirements) {
        search.push({
          key: requirement.key,
          kind: 'delta-requirement',
          title: requirement.title,
          context: `${change.title} / ${displayName(delta.path)}`,
          text: requirement.raw,
          path: requirement.source.path,
          capabilityPath: delta.path,
          changeName: change.name,
          changeActive: change.active,
          operation: requirement.operation,
          reviewable: false,
        });
      }
    }
  }

  if (scan.config) {
    search.push({
      key: 'config',
      kind: 'config',
      title: 'Project Configuration',
      context: 'OpenSpec',
      text: scan.config.text,
      path: scan.config.relativePath,
      reviewable: false,
    });
  }

  return {
    found: scan.found,
    rootName: displayName(scan.rootUri.path.split('/').filter(Boolean).pop() ?? 'Workspace'),
    rootUri: scan.rootUri.toString(),
    counts: {
      capabilities: capabilities.length,
      requirements: requirementCount,
      scenarios: scenarioCount,
      activeChanges: activeChanges.length,
      archivedChanges: archivedChanges.length,
      parsingWarnings: diagnostics.filter((entry) => entry.severity === 'warning').length,
    },
    capabilities: capabilities.map(toCapabilitySummary),
    activeChanges,
    archivedChanges,
    ...(scan.config ? { config: { path: scan.config.relativePath } } : {}),
    diagnostics,
    search,
  };
}

function toCapabilitySummary(capability: OpenSpecCapabilityDetail): OpenSpecCapabilitySummary {
  return {
    path: capability.path,
    name: capability.name,
    title: capability.title,
    purpose: capability.purpose,
    requirementCount: capability.requirementCount,
    scenarioCount: capability.scenarioCount,
    requirements: capability.requirements.map((requirement) => ({
      key: requirement.key,
      title: requirement.title,
      line: requirement.line,
      scenarioCount: requirement.scenarioCount,
      review: requirement.review,
      contentHash: requirement.contentHash,
      source: requirement.source,
    })),
    source: capability.source,
  };
}

function toChangeSummary(change: OpenSpecChangeDetail): OpenSpecChangeSummary {
  return {
    name: change.name,
    title: change.title,
    path: change.path,
    active: change.active,
    ...(change.archivedAt ? { archivedAt: change.archivedAt } : {}),
    artifactKinds: change.artifactKinds,
    capabilities: change.capabilities,
    requirementCounts: change.requirementCounts,
    taskTotal: change.taskTotal,
    taskCompleted: change.taskCompleted,
    taskProgress: change.taskProgress,
    source: change.source,
  };
}

function configElement(file: OpenSpecFile): OpenSpecElementDetail {
  let values: unknown;
  let error: string | undefined;
  try {
    values = parseYaml(file.text);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : 'The configuration could not be parsed.';
  }
  return {
    key: 'config',
    kind: 'config',
    title: 'Project Configuration',
    identifier: file.relativePath,
    breadcrumb: ['Project Configuration'],
    source: { path: file.relativePath },
    review: 'not-reviewed',
    reviewable: false,
    config: {
      path: file.relativePath,
      text: file.text,
      ...(values !== undefined ? { values } : {}),
      ...(error ? { error } : {}),
    },
  };
}

function capabilityPathFromSpec(relativePath: string): string | undefined {  const prefix = 'openspec/specs/';
  if (!relativePath.startsWith(prefix) || !relativePath.endsWith('/spec.md')) {
    return undefined;
  }
  return relativePath.slice(prefix.length, -'/spec.md'.length);
}

function capabilityElement(capability: OpenSpecCapabilityDetail): OpenSpecElementDetail {
  return {
    key: capabilityKey(capability.path),
    kind: 'capability',
    title: capability.title,
    identifier: capability.path,
    breadcrumb: ['Specifications', capability.title],
    source: capability.source,
    review: 'not-reviewed',
    reviewable: false,
    capability,
    contentHash: undefined,
    documentBlocks: capability.documentBlocks,
  };
}

function requirementElement(
  capability: OpenSpecCapabilityDetail,
  requirement: OpenSpecRequirementDetail,
): OpenSpecElementDetail {
  return {
    key: requirement.key,
    kind: 'requirement',
    title: requirement.title,
    identifier: requirement.key,
    breadcrumb: ['Specifications', capability.title, requirement.title],
    source: requirement.source,
    review: requirement.review,
    reviewable: true,
    contentHash: requirement.contentHash,
    requirement,
    documentBlocks: capability.documentBlocks,
  };
}

function scenarioElement(
  capability: OpenSpecCapabilityDetail,
  requirement: OpenSpecRequirementDetail,
  scenario: OpenSpecScenarioDetail,
): OpenSpecElementDetail {
  return {
    key: scenario.key,
    kind: 'scenario',
    title: scenario.title,
    identifier: scenario.key,
    breadcrumb: ['Specifications', capability.title, requirement.title, scenario.title],
    source: scenario.source,
    review: scenario.review,
    reviewable: true,
    contentHash: scenario.contentHash,
    scenario,
    documentBlocks: capability.documentBlocks,
  };
}

function changeElement(change: OpenSpecChangeDetail): OpenSpecElementDetail {
  return {
    key: changeKey(change.name),
    kind: 'change',
    title: change.title,
    identifier: change.name,
    breadcrumb: [change.active ? 'Active Changes' : 'Archived Changes', change.title],
    source: change.source,
    review: 'not-reviewed',
    reviewable: false,
    change,
    documentBlocks: change.proposal?.blocks,
  };
}

function artifactElement(
  change: OpenSpecChangeDetail,
  artifact: OpenSpecArtifactDetail,
  key: string,
): OpenSpecElementDetail {
  return {
    key,
    kind: 'artifact',
    title: artifact.name,
    identifier: artifact.path,
    breadcrumb: [
      change.active ? 'Active Changes' : 'Archived Changes',
      change.title,
      artifact.name,
    ],
    source: { path: artifact.path },
    review: 'not-reviewed',
    reviewable: false,
    artifact,
    changeName: change.name,
  };
}

function deltaRequirementElement(
  change: OpenSpecChangeDetail,
  capabilityPath: string,
  requirement: OpenSpecDeltaRequirement,
): OpenSpecElementDetail {
  return {
    key: requirement.key,
    kind: 'delta-requirement',
    title: requirement.title,
    identifier: requirement.key,
    breadcrumb: [
      change.active ? 'Active Changes' : 'Archived Changes',
      change.title,
      displayName(capabilityPath),
      requirement.title,
    ],
    source: requirement.source,
    review: 'not-reviewed',
    reviewable: false,
    delta: requirement,
    deltaOperation: requirement.operation,
    changeName: change.name,
    documentBlocks: requirement.blocks,
  };
}
