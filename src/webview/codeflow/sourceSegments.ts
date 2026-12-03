import type { CodeFlowRange } from '../../shared/codeflow';

export interface SourceCallSite {
  edgeId: string;
  range: CodeFlowRange;
}

export interface SourceSegment {
  text: string;
  edgeId?: string;
}

export interface SourceLine {
  lineNumber: number;
  segments: SourceSegment[];
  hasCallSite: boolean;
}

/**
 * Builds renderable source lines and splits each line around provider-reported
 * call-site ranges. Segments never overlap; an overlapping range is merged
 * into the first call site so the source remains safe to render.
 */
export function buildSourceLines(
  text: string,
  startLine: number,
  callSites: readonly SourceCallSite[],
): SourceLine[] {
  const lines = text.split('\n');
  return lines.map((lineText, index) => {
    const absoluteLine = startLine - 1 + index;
    const ranges = callSites
      .map((site) => ({
        edgeId: site.edgeId,
        start:
          site.range.startLine === absoluteLine
            ? site.range.startCharacter
            : site.range.startLine < absoluteLine
              ? 0
              : undefined,
        end:
          site.range.endLine === absoluteLine
            ? site.range.endCharacter
            : site.range.endLine > absoluteLine
              ? lineText.length
              : undefined,
      }))
      .filter(
        (range): range is { edgeId: string; start: number; end: number } =>
          range.start !== undefined &&
          range.end !== undefined &&
          range.start < range.end &&
          range.start < lineText.length,
      )
      .map((range) => ({
        ...range,
        start: Math.max(0, range.start),
        end: Math.min(lineText.length, range.end),
      }))
      .sort((left, right) => left.start - right.start);

    if (ranges.length === 0) {
      return {
        lineNumber: startLine + index,
        segments: [{ text: lineText }],
        hasCallSite: false,
      };
    }

    const segments: SourceSegment[] = [];
    let cursor = 0;
    let hasCallSite = false;
    for (const range of ranges) {
      if (range.start < cursor) {
        continue;
      }
      if (range.start > cursor) {
        segments.push({ text: lineText.slice(cursor, range.start) });
      }
      segments.push({
        text: lineText.slice(range.start, range.end),
        edgeId: range.edgeId,
      });
      hasCallSite = true;
      cursor = range.end;
    }
    if (cursor < lineText.length) {
      segments.push({ text: lineText.slice(cursor) });
    }
    return {
      lineNumber: startLine + index,
      segments,
      hasCallSite,
    };
  });
}
