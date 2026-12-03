import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_CODE_FLOW_LAYOUT,
  normalizeLayout,
  readCodeFlowLayout,
  writeCodeFlowLayout,
} from './layoutPersistence';

describe('layout persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns the default layout when nothing is stored', () => {
    expect(readCodeFlowLayout('workspace-a')).toEqual(DEFAULT_CODE_FLOW_LAYOUT);
  });

  it('persists and restores a layout per workspace', () => {
    writeCodeFlowLayout('workspace-a', {
      leftWidth: 28,
      centerWidth: 30,
      leftCollapsed: true,
      centerCollapsed: false,
    });
    expect(readCodeFlowLayout('workspace-a')).toMatchObject({
      leftWidth: 28,
      centerWidth: 30,
      leftCollapsed: true,
    });
    expect(readCodeFlowLayout('workspace-b')).toEqual(DEFAULT_CODE_FLOW_LAYOUT);
  });

  it('normalizes unsafe percentages', () => {
    expect(
      normalizeLayout({
        leftWidth: 1,
        centerWidth: 99,
        leftCollapsed: false,
        centerCollapsed: false,
      }),
    ).toMatchObject({ leftWidth: 14, centerWidth: 55 });
  });

  it('recovers from malformed storage', () => {
    window.localStorage.setItem('ikanban.codeflow.layout:broken', '{');
    expect(readCodeFlowLayout('broken')).toEqual(DEFAULT_CODE_FLOW_LAYOUT);
  });
});
