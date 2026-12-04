import { createHash } from 'node:crypto';
import type {
  OpenSpecArtifactDetail,
  OpenSpecArtifactKind,
  OpenSpecCapabilityDetail,
  OpenSpecChangeDetail,
  OpenSpecDeltaCapability,
  OpenSpecDeltaOperation,
  OpenSpecDeltaRequirement,
  OpenSpecDiagnostic,
  OpenSpecRequirementDetail,
  OpenSpecScenarioDetail,
  OpenSpecScenarioStep,
  OpenSpecTask,
  OpenSpecTaskDocument,
  OpenSpecTaskGroup,
} from '../../shared/openspec';
import {
  capabilityKey,
  deltaRequirementKey,
  displayName,
  normalizeSemanticText,
  requirementKey,
  scenarioKey,
} from '../../shared/openspecDisplay';
import {
  collectSections,
  diagnostic,
  findSection,
  lastLine,
  parseMarkdown,
  plainTextFromBlocks,
} from './markdown';

export function semanticHash(value: string): string {
  return `sha256:${createHash('sha256').update(normalizeSemanticText(value)).digest('hex')}`;
}

export interface ParsedCapability {
  capability: OpenSpecCapabilityDetail;
  diagnostics: OpenSpecDiagnostic[];
}

export function parseCapabilityDocument(
  path: string,
  capabilityPath: string,
  text: string,
): ParsedCapability {
  const parsed = parseMarkdown(text, path);
  const diagnostics: OpenSpecDiagnostic[] = [];
  const title =
    parsed.sections[0]?.title?.replace(/\s+Specification$/i, '').trim() ||
    displayName(capabilityPath);
  const purposeSection = findSection(parsed.sections, (sectionTitle) =>
    /^purpose$/i.test(sectionTitle.trim()),
  );
  const requirementSections = collectSections(parsed.sections, (sectionTitle) =>
    /^Requirement\s*:/i.test(sectionTitle.trim()),
  );

  const seen = new Map<string, number>();
  const requirements = requirementSections.map((section) => {
    const titleValue = section.title.replace(/^Requirement\s*:\s*/i, '').trim();
    const slug = titleValue.toLowerCase();
    const ordinal = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, ordinal);
    if (ordinal > 1) {
      diagnostics.push(
        diagnostic(
          path,
          `Duplicate requirement title "${titleValue}" is tracked separately.`,
          section.line,
          'parser/duplicate-requirement',
        ),
      );
    }
    const scenarioSeen = new Map<string, number>();
    const scenarios = section.children
      .filter((child) => /^Scenario\s*:/i.test(child.title.trim()))
      .map((child) => {
        const scenarioTitle = child.title.replace(/^Scenario\s*:\s*/i, '').trim();
        const scenarioSlug = scenarioTitle.toLowerCase();
        const scenarioOrdinal = (scenarioSeen.get(scenarioSlug) ?? 0) + 1;
        scenarioSeen.set(scenarioSlug, scenarioOrdinal);
        const raw = plainTextFromBlocks(child.blocks);
        const detail: OpenSpecScenarioDetail = {
          key: scenarioKey(path, titleValue, scenarioTitle, scenarioOrdinal),
          title: scenarioTitle || 'Untitled scenario',
          line: child.line,
          stepCount: 0,
          review: 'not-reviewed',
          contentHash: semanticHash(`${scenarioTitle}\n${raw}`),
          source: {
            path,
            range: {
              startLine: child.line,
              endLine: Math.max(child.line, lastLine(child.blocks, child.line)),
            },
          },
          steps: extractScenarioSteps(child.blocks),
          blocks: child.blocks,
          raw,
        };
        detail.stepCount = detail.steps.length;
        if (!scenarioTitle) {
          diagnostics.push(
            diagnostic(
              path,
              'A scenario is missing a title and was labeled "Untitled scenario".',
              child.line,
              'parser/scenario-title',
            ),
          );
        }
        return detail;
      });

    const body = plainTextFromBlocks(section.blocks);
    const detail: OpenSpecRequirementDetail = {
      key: requirementKey(path, titleValue, ordinal),
      title: titleValue || 'Untitled requirement',
      line: section.line,
      scenarioCount: scenarios.length,
      review: 'not-reviewed',
      contentHash: semanticHash(
        [titleValue, body, ...scenarios.map((scenario) => `${scenario.title}\n${scenario.raw}`)].join(
          '\n',
        ),
      ),
      source: {
        path,
        range: {
          startLine: section.line,
          endLine: Math.max(
            section.line,
            lastLine(section.blocks, section.line),
            ...scenarios.map((scenario) => scenario.source.range?.endLine ?? scenario.line),
          ),
        },
      },
      body,
      blocks: section.blocks,
      scenarios,
      raw: plainTextFromBlocks([...section.blocks, ...scenarioBlocks(section)]),
      capabilityPath,
      capabilityName: title,
    };
    return detail;
  });

  if (requirements.length === 0 && parsed.text.trim().length > 0) {
    diagnostics.push(
      diagnostic(
        path,
        'No requirements were recognized in this specification.',
        undefined,
        'parser/no-requirements',
      ),
    );
  }

  const capability: OpenSpecCapabilityDetail = {
    path: capabilityPath,
    name: capabilityPath,
    title,
    purpose: purposeSection ? plainTextFromBlocks(purposeSection.blocks) : '',
    requirementCount: requirements.length,
    scenarioCount: requirements.reduce((total, item) => total + item.scenarios.length, 0),
    requirements,
    source: {
      path,
      range: {
        startLine: parsed.sections[0]?.line ?? 1,
        endLine: Math.max(1, lastLine(parsed.blocks, parsed.lineCount)),
      },
    },
    purposeBlocks: purposeSection?.blocks ?? [],
    documentBlocks: parsed.blocks,
  };

  return { capability, diagnostics };
}

function scenarioBlocks(section: {
  children: Array<{ blocks: import('../../shared/openspec').OpenSpecBlock[] }>;
}): import('../../shared/openspec').OpenSpecBlock[] {
  return section.children.flatMap((child) => child.blocks);
}

export function extractScenarioSteps(
  blocks: readonly import('../../shared/openspec').OpenSpecBlock[],
): OpenSpecScenarioStep[] {
  const lines: string[] = [];
  const visit = (items: readonly import('../../shared/openspec').OpenSpecBlock[]) => {
    for (const block of items) {
      if (block.kind === 'list' && block.items) {
        for (const item of block.items) {
          lines.push(...item.text.split('\n'));
          visit(item.blocks.filter((nested) => nested.kind !== 'paragraph'));
        }
      } else if (block.kind === 'paragraph' || block.kind === 'heading') {
        lines.push(...block.text.split('\n'));
      } else if (block.kind === 'blockquote' && block.children) {
        visit(block.children);
      }
    }
  };
  visit(blocks);

  const steps: OpenSpecScenarioStep[] = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/^\s*[-*+]\s+/, '').trim();
    const match = /^(GIVEN|WHEN|THEN|AND|BUT)\b\s*(?:[—–:-]\s*)?(.*)$/i.exec(line);
    if (match) {
      steps.push({
        keyword: match[1]!.toUpperCase() as OpenSpecScenarioStep['keyword'],
        text: match[2] ?? '',
      });
    }
  }
  return steps;
}

export function parseArtifactDocument(
  path: string,
  kind: OpenSpecArtifactKind,
  name: string,
  text: string,
): OpenSpecArtifactDetail {
  const parsed = parseMarkdown(text, path);
  return {
    name,
    kind,
    path,
    blocks: parsed.blocks,
    sections: parsed.sections,
    text,
  };
}

export function parseTasksDocument(text: string): OpenSpecTaskDocument {
  const parsed = parseMarkdown(text, 'tasks.md');
  const groups: OpenSpecTaskGroup[] = [];
  const top = parsed.sections[0];
  const groupSections =
    top && top.level === 1 && top.children.length > 0 ? top.children : parsed.sections;

  for (const section of groupSections) {
    const tasks = tasksFromBlocks(section.blocks);
    if (tasks.length === 0) {
      continue;
    }
    groups.push({
      title: section.title,
      line: section.line,
      tasks,
      total: 0,
      completed: 0,
    });
  }

  if (groups.length === 0) {
    const tasks = tasksFromBlocks(parsed.blocks);
    if (tasks.length > 0) {
      groups.push({
        title: 'Tasks',
        line: 1,
        tasks,
        total: 0,
        completed: 0,
      });
    }
  }

  // A source line can host at most one task. Deduplicating by line keeps a
  // document that is processed twice from rendering its tasks twice, while two
  // distinct lines with identical text remain two genuine tasks.
  const seenLines = new Set<number>();
  const uniqueGroups: OpenSpecTaskGroup[] = [];
  for (const group of groups) {
    const tasks = dedupeTasksByLine(group.tasks, seenLines);
    if (tasks.length === 0) {
      continue;
    }
    const flattened = flattenTasks(tasks);
    uniqueGroups.push({
      ...group,
      tasks,
      total: flattened.length,
      completed: flattened.filter((task) => task.completed).length,
    });
  }

  const all = uniqueGroups.flatMap((group) => flattenTasks(group.tasks));
  return {
    groups: uniqueGroups,
    total: all.length,
    completed: all.filter((task) => task.completed).length,
    pending: all.filter((task) => !task.completed).length,
  };
}

export function dedupeTasksByLine(
  tasks: readonly OpenSpecTask[],
  seenLines: Set<number> = new Set<number>(),
): OpenSpecTask[] {
  const result: OpenSpecTask[] = [];
  for (const task of tasks) {
    if (seenLines.has(task.line)) {
      continue;
    }
    seenLines.add(task.line);
    result.push({
      ...task,
      subtasks: dedupeTasksByLine(task.subtasks, seenLines),
    });
  }
  return result;
}

function tasksFromBlocks(
  blocks: readonly import('../../shared/openspec').OpenSpecBlock[],
): OpenSpecTask[] {
  const tasks: OpenSpecTask[] = [];
  for (const block of blocks) {
    if (block.kind === 'list' && block.items) {
      for (const item of block.items) {
        if (item.checked === null) {
          tasks.push(...tasksFromBlocks(item.blocks));
          continue;
        }
        tasks.push({
          text: item.text,
          completed: item.checked,
          line: item.line,
          subtasks: tasksFromBlocks(item.blocks),
        });
      }
    } else if (block.children) {
      tasks.push(...tasksFromBlocks(block.children));
    }
  }
  return tasks;
}

function flattenTasks(tasks: readonly OpenSpecTask[]): OpenSpecTask[] {
  return tasks.flatMap((task) => [task, ...flattenTasks(task.subtasks)]);
}

export function parseDeltaDocument(
  path: string,
  changeName: string,
  capabilityPath: string,
  text: string,
): { capability: OpenSpecDeltaCapability; diagnostics: OpenSpecDiagnostic[] } {
  const parsed = parseMarkdown(text, path);
  const diagnostics: OpenSpecDiagnostic[] = [];
  const operations: Array<{ title: string; operation: OpenSpecDeltaOperation }> = [
    { title: 'ADDED Requirements', operation: 'ADDED' },
    { title: 'MODIFIED Requirements', operation: 'MODIFIED' },
    { title: 'REMOVED Requirements', operation: 'REMOVED' },
    { title: 'RENAMED Requirements', operation: 'RENAMED' },
  ];
  const requirements: OpenSpecDeltaRequirement[] = [];

  for (const { title, operation } of operations) {
    const operationSections = collectSections(
      parsed.sections,
      (sectionTitle) => sectionTitle.trim().toLowerCase() === title.toLowerCase(),
    );
    for (const operationSection of operationSections) {
      const requirementSections = operationSection.children.filter((child) =>
        /^Requirement\s*:/i.test(child.title.trim()),
      );
      const seen = new Map<string, number>();
      for (const section of requirementSections) {
        const requirementTitle = section.title.replace(/^Requirement\s*:\s*/i, '').trim();
        const slug = requirementTitle.toLowerCase();
        const ordinal = (seen.get(slug) ?? 0) + 1;
        seen.set(slug, ordinal);
        const rawBlocks = section.blocks;
        const bodyText = plainTextFromBlocks(rawBlocks);
        const previousMatch = /(?:^|\n)\s*(?:\*\*)?FROM(?:\*\*)?\s*:\s*(.+)/i.exec(bodyText);
        const scenarioSeen = new Map<string, number>();
        const scenarios = section.children
          .filter((child) => /^Scenario\s*:/i.test(child.title.trim()))
          .map((child) => {
            const scenarioTitle = child.title.replace(/^Scenario\s*:\s*/i, '').trim();
            const scenarioSlug = scenarioTitle.toLowerCase();
            const scenarioOrdinal = (scenarioSeen.get(scenarioSlug) ?? 0) + 1;
            scenarioSeen.set(scenarioSlug, scenarioOrdinal);
            const raw = plainTextFromBlocks(child.blocks);
            const detail: OpenSpecScenarioDetail = {
              key: scenarioKey(path, requirementTitle, scenarioTitle, scenarioOrdinal),
              title: scenarioTitle || 'Untitled scenario',
              line: child.line,
              stepCount: 0,
              review: 'not-reviewed',
              contentHash: semanticHash(`${scenarioTitle}\n${raw}`),
              source: {
                path,
                range: {
                  startLine: child.line,
                  endLine: Math.max(child.line, lastLine(child.blocks, child.line)),
                },
              },
              steps: extractScenarioSteps(child.blocks),
              blocks: child.blocks,
              raw,
            };
            detail.stepCount = detail.steps.length;
            return detail;
          });
        requirements.push({
          key: deltaRequirementKey(changeName, capabilityPath, requirementTitle, ordinal),
          operation,
          title: requirementTitle || 'Untitled requirement',
          ...(previousMatch ? { previousTitle: previousMatch[1]!.trim() } : {}),
          blocks: rawBlocks,
          scenarios,
          raw: plainTextFromBlocks([
            ...rawBlocks,
            ...section.children.flatMap((child) => child.blocks),
          ]),
          source: {
            path,
            range: {
              startLine: section.line,
              endLine: Math.max(
                section.line,
                lastLine(rawBlocks, section.line),
                ...scenarios.map((scenario) => scenario.source.range?.endLine ?? scenario.line),
              ),
            },
          },
        });
      }
    }
  }

  if (requirements.length === 0) {
    diagnostics.push(
      diagnostic(
        path,
        'No delta requirements were recognized in this change specification.',
        undefined,
        'parser/no-delta-requirements',
      ),
    );
  }

  return {
    capability: {
      path: capabilityPath,
      name: capabilityPath,
      requirements,
    },
    diagnostics,
  };
}

export function buildChangeDetails(options: {
  name: string;
  path: string;
  active: boolean;
  archivedAt?: string;
  proposal?: OpenSpecArtifactDetail;
  design?: OpenSpecArtifactDetail;
  tasks?: OpenSpecTaskDocument;
  deltas: OpenSpecDeltaCapability[];
  artifacts: OpenSpecArtifactDetail[];
}): OpenSpecChangeDetail {
  const requirementCounts: Record<OpenSpecDeltaOperation, number> = {
    ADDED: 0,
    MODIFIED: 0,
    REMOVED: 0,
    RENAMED: 0,
  };
  for (const delta of options.deltas) {
    for (const requirement of delta.requirements) {
      requirementCounts[requirement.operation] += 1;
    }
  }
  const tasks = options.tasks ?? { groups: [], total: 0, completed: 0, pending: 0 };
  const artifactKinds = options.artifacts.map((artifact) => artifact.kind);
  return {
    name: options.name,
    title: displayName(options.name),
    path: options.path,
    active: options.active,
    ...(options.archivedAt ? { archivedAt: options.archivedAt } : {}),
    artifactKinds,
    capabilities: options.deltas.map((delta) => delta.path),
    requirementCounts,
    taskTotal: tasks.total,
    taskCompleted: tasks.completed,
    taskProgress: tasks.total === 0 ? 0 : Math.round((tasks.completed / tasks.total) * 100),
    source: { path: options.path },
    ...(options.proposal ? { proposal: options.proposal } : {}),
    ...(options.design ? { design: options.design } : {}),
    tasks,
    deltas: options.deltas,
    artifacts: options.artifacts,
  };
}

export function capabilityOf(
  parsed: ParsedCapability,
  reviewLookup?: (key: string) => 'not-reviewed' | 'reviewed' | 'needs-revision' | 'content-updated',
): OpenSpecCapabilityDetail {
  if (!reviewLookup) {
    return parsed.capability;
  }
  const requirements = parsed.capability.requirements as OpenSpecRequirementDetail[];
  for (const requirement of requirements) {
    requirement.review = reviewLookup(requirement.key);
    for (const scenario of requirement.scenarios) {
      scenario.review = reviewLookup(scenario.key);
    }
  }
  return parsed.capability;
}

export function capabilityKeyOf(path: string): string {
  return capabilityKey(path);
}

export { capabilityKey };
