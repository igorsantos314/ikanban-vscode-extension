export interface CodeFlowLayout {
  leftWidth: number;
  centerWidth: number;
  leftCollapsed: boolean;
  centerCollapsed: boolean;
}

export const DEFAULT_CODE_FLOW_LAYOUT: CodeFlowLayout = {
  leftWidth: 22,
  centerWidth: 33,
  leftCollapsed: false,
  centerCollapsed: false,
};

export function readCodeFlowLayout(workspaceKey: string): CodeFlowLayout {
  try {
    const raw = window.localStorage.getItem(layoutKey(workspaceKey));
    if (!raw) {
      return { ...DEFAULT_CODE_FLOW_LAYOUT };
    }
    const parsed = JSON.parse(raw) as Partial<CodeFlowLayout>;
    return normalizeLayout({
      ...DEFAULT_CODE_FLOW_LAYOUT,
      ...parsed,
    });
  } catch {
    return { ...DEFAULT_CODE_FLOW_LAYOUT };
  }
}

export function writeCodeFlowLayout(
  workspaceKey: string,
  layout: CodeFlowLayout,
): void {
  try {
    window.localStorage.setItem(
      layoutKey(workspaceKey),
      JSON.stringify(normalizeLayout(layout)),
    );
  } catch {
    // Layout persistence is best effort.
  }
}

export function normalizeLayout(layout: CodeFlowLayout): CodeFlowLayout {
  const leftWidth = clamp(layout.leftWidth, 14, 40);
  const centerWidth = clamp(layout.centerWidth, 20, 55);
  return {
    leftWidth,
    centerWidth: Math.min(centerWidth, 100 - leftWidth - 25),
    leftCollapsed: Boolean(layout.leftCollapsed),
    centerCollapsed: Boolean(layout.centerCollapsed),
  };
}

function layoutKey(workspaceKey: string): string {
  return `ikanban.codeflow.layout:${workspaceKey}`;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}
