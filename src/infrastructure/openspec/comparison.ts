import type {
  OpenSpecCapabilityDetail,
  OpenSpecComparison,
  OpenSpecDeltaRequirement,
  OpenSpecRequirementDetail,
  OpenSpecScenarioDiff,
  OpenSpecTextDiff,
} from '../../shared/openspec';
import { normalizeSemanticText, slugify } from '../../shared/openspecDisplay';

export function compareRequirement(
  capability: OpenSpecCapabilityDetail,
  proposal: OpenSpecDeltaRequirement,
  capabilityPath: string,
): OpenSpecComparison {
  const requirements = capability.requirements;
  const byTitle = requirements.filter(
    (item) => item.title.trim().toLowerCase() === proposal.title.trim().toLowerCase(),
  );
  const byPrevious = proposal.previousTitle
    ? requirements.filter(
        (item) =>
          item.title.trim().toLowerCase() === proposal.previousTitle!.trim().toLowerCase(),
      )
    : [];
  const normalizedTitle = slugify(proposal.previousTitle ?? proposal.title);
  const byNormalized = requirements.filter((item) => slugify(item.title) === normalizedTitle);

  const candidates =
    byTitle.length > 0 ? byTitle : byPrevious.length > 0 ? byPrevious : byNormalized;

  if (candidates.length === 0) {
    return {
      status: 'missing',
      message: `No current requirement matches "${proposal.previousTitle ?? proposal.title}".`,
      capabilityPath,
      requirementKey: proposal.key,
      proposed: proposal,
      texts: [],
      scenarios: [],
    };
  }
  if (candidates.length > 1) {
    return {
      status: 'ambiguous',
      message: `More than one current requirement matches "${proposal.previousTitle ?? proposal.title}".`,
      capabilityPath,
      requirementKey: proposal.key,
      proposed: proposal,
      texts: [],
      scenarios: [],
    };
  }

  const current = candidates[0]!;
  return {
    status: 'ok',
    capabilityPath,
    requirementKey: proposal.key,
    current,
    proposed: proposal,
    texts: diffText(current, proposal),
    scenarios: diffScenarios(current, proposal),
  };
}

function diffText(
  current: OpenSpecRequirementDetail,
  proposed: OpenSpecDeltaRequirement,
): OpenSpecTextDiff[] {
  const left = [current.title, ...current.body.split('\n')].map(normalizeLine);
  const right = [proposed.title, ...plainText(proposed).split('\n')].map(normalizeLine);
  return diffLines(left, right);
}

function diffScenarios(
  current: OpenSpecRequirementDetail,
  proposed: OpenSpecDeltaRequirement,
): OpenSpecScenarioDiff[] {
  const currentByTitle = new Map(
    current.scenarios.map((scenario) => [scenario.title.trim().toLowerCase(), scenario]),
  );
  const proposedByTitle = new Map(
    proposed.scenarios.map((scenario) => [scenario.title.trim().toLowerCase(), scenario]),
  );
  const titles = new Set([...currentByTitle.keys(), ...proposedByTitle.keys()]);
  const diffs: OpenSpecScenarioDiff[] = [];
  for (const title of titles) {
    const left = currentByTitle.get(title);
    const right = proposedByTitle.get(title);
    if (left && right) {
      const changed =
        normalizeSemanticText(left.raw) !== normalizeSemanticText(right.raw) ||
        left.steps.map((step) => `${step.keyword}:${step.text}`).join('|') !==
          right.steps.map((step) => `${step.keyword}:${step.text}`).join('|');
      diffs.push({
        kind: changed ? 'modified' : 'unchanged',
        title: left.title,
        ...(changed
          ? { currentText: left.raw, proposedText: right.raw }
          : {}),
      });
    } else if (right) {
      diffs.push({ kind: 'added', title: right.title, proposedText: right.raw });
    } else if (left) {
      diffs.push({ kind: 'removed', title: left.title, currentText: left.raw });
    }
  }
  return diffs;
}

function plainText(requirement: OpenSpecDeltaRequirement): string {
  return requirement.raw;
}

function normalizeLine(value: string): string {
  return normalizeSemanticText(value);
}

function diffLines(current: string[], proposed: string[]): OpenSpecTextDiff[] {
  const table = buildLcsTable(current, proposed);
  const result: OpenSpecTextDiff[] = [];
  let left = 0;
  let right = 0;
  while (left < current.length && right < proposed.length) {
    if (current[left] === proposed[right]) {
      result.push({ kind: 'unchanged', text: current[left] ?? '' });
      left += 1;
      right += 1;
    } else if ((table[left + 1]?.[right] ?? 0) >= (table[left]?.[right + 1] ?? 0)) {
      result.push({ kind: 'removed', text: current[left] ?? '' });
      left += 1;
    } else {
      result.push({ kind: 'added', text: proposed[right] ?? '' });
      right += 1;
    }
  }
  while (left < current.length) {
    result.push({ kind: 'removed', text: current[left] ?? '' });
    left += 1;
  }
  while (right < proposed.length) {
    result.push({ kind: 'added', text: proposed[right] ?? '' });
    right += 1;
  }
  return result.filter((entry) => entry.text.length > 0 || entry.kind !== 'unchanged');
}

function buildLcsTable(left: readonly string[], right: readonly string[]): number[][] {
  const table: number[][] = Array.from({ length: left.length + 1 }, () =>
    Array.from({ length: right.length + 1 }, () => 0),
  );
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i]![j] =
        left[i] === right[j]
          ? (table[i + 1]?.[j + 1] ?? 0) + 1
          : Math.max(table[i + 1]?.[j] ?? 0, table[i]?.[j + 1] ?? 0);
    }
  }
  return table;
}
