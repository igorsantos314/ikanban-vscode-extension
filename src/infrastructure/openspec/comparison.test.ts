import { describe, expect, it } from 'vitest';
import { compareRequirement } from './comparison';
import { parseCapabilityDocument, parseDeltaDocument } from './semantics';
import { CAPABILITY_SPEC, DELTA_SPEC } from '../../test/helpers/openspecFixtures';

function setup() {
  const capability = parseCapabilityDocument('specs/task/spec.md', 'task', CAPABILITY_SPEC)
    .capability;
  const delta = parseDeltaDocument(
    'changes/c/specs/task/spec.md',
    'c',
    'task',
    DELTA_SPEC,
  ).capability.requirements;
  return { capability, delta };
}

describe('compareRequirement', () => {
  it('compares a modified requirement and its added scenario', () => {
    const { capability, delta } = setup();
    const modified = delta.find((item) => item.operation === 'MODIFIED')!;
    const comparison = compareRequirement(capability, modified, 'task');
    expect(comparison.status).toBe('ok');
    expect(comparison.current?.title).toBe('Create task');
    expect(comparison.texts.some((line) => line.kind === 'removed')).toBe(true);
    expect(comparison.texts.some((line) => line.kind === 'added')).toBe(true);
    expect(comparison.scenarios.some((scenario) => scenario.kind === 'added')).toBe(true);
  });

  it('matches a rename through FROM/TO and reports missing when absent', () => {
    const { capability, delta } = setup();
    const renamed = delta.find((item) => item.operation === 'RENAMED')!;
    expect(compareRequirement(capability, renamed, 'task').status).toBe('ok');
    const missing = { ...renamed, title: 'Unknown', previousTitle: 'Unknown' };
    expect(compareRequirement(capability, missing, 'task').status).toBe('missing');
  });
});
