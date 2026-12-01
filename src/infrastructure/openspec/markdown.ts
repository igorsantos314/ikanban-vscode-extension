import MarkdownIt from 'markdown-it';
import type MarkdownItType from 'markdown-it';
import type {
  OpenSpecBlock,
  OpenSpecDiagnostic,
  OpenSpecInline,
  OpenSpecListItem,
  OpenSpecSection,
} from '../../shared/openspec';

type Token = MarkdownItType.Token;

const md = new MarkdownIt({
  html: false,
  linkify: false,
  typographer: false,
});

export interface ParsedMarkdown {
  blocks: OpenSpecBlock[];
  sections: OpenSpecSection[];
  text: string;
  lineCount: number;
}

export function parseMarkdown(text: string, _path = ''): ParsedMarkdown {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let tokens: Token[] = [];
  try {
    tokens = md.parse(text, {});
  } catch {
    return {
      blocks: [
        {
          kind: 'paragraph',
          text,
          inlines: [{ text }],
          line: 1,
        },
      ],
      sections: [],
      text,
      lineCount: lines.length,
    };
  }

  const state = { index: 0 };
  const blocks = parseBlockSequence(tokens, state, tokens.length);
  const root = groupSections(blocks);
  return {
    blocks,
    sections: root.children,
    text,
    lineCount: Math.max(1, lines.length),
  };
}

function parseBlockSequence(tokens: Token[], state: { index: number }, end: number): OpenSpecBlock[] {
  const blocks: OpenSpecBlock[] = [];
  while (state.index < end && state.index < tokens.length) {
    const token = tokens[state.index]!;
    if (
      token.type === 'bullet_list_close' ||
      token.type === 'ordered_list_close' ||
      token.type === 'list_item_close' ||
      token.type === 'blockquote_close' ||
      token.type === 'heading_close' ||
      token.type === 'paragraph_close' ||
      token.type === 'table_close'
    ) {
      return blocks;
    }

    if (token.type === 'heading_open') {
      const inline = tokens[state.index + 1];
      state.index += 3;
      blocks.push({
        kind: 'heading',
        text: inline?.content ?? '',
        inlines: parseInline(inline),
        level: Number(token.tag.replace('h', '')) || 1,
        line: (token.map?.[0] ?? 0) + 1,
      });
      continue;
    }

    if (token.type === 'paragraph_open') {
      const inline = tokens[state.index + 1];
      state.index += 3;
      blocks.push({
        kind: 'paragraph',
        text: inline?.content ?? '',
        inlines: parseInline(inline),
        line: (token.map?.[0] ?? inline?.map?.[0] ?? 0) + 1,
      });
      continue;
    }

    if (token.type === 'fence' || token.type === 'code_block') {
      state.index += 1;
      blocks.push({
        kind: 'code',
        text: token.content.replace(/\n$/, ''),
        lang: token.info.trim().split(/\s+/)[0] ?? '',
        line: (token.map?.[0] ?? 0) + 1,
      });
      continue;
    }

    if (token.type === 'bullet_list_open' || token.type === 'ordered_list_open') {
      const ordered = token.type === 'ordered_list_open';
      const start = (token.map?.[0] ?? 0) + 1;
      const expectedClose = ordered ? 'ordered_list_close' : 'bullet_list_close';
      state.index += 1;
      const items: OpenSpecListItem[] = [];
      while (state.index < tokens.length) {
        const next = tokens[state.index]!;
        if (next.type === expectedClose) {
          state.index += 1;
          break;
        }
        if (next.type !== 'list_item_open') {
          state.index += 1;
          continue;
        }
        const itemLine = (next.map?.[0] ?? 0) + 1;
        state.index += 1;
        const itemBlocks = parseBlockSequence(tokens, state, tokens.length);
        if (tokens[state.index]?.type === 'list_item_close') {
          state.index += 1;
        }
        const firstParagraph = itemBlocks.find((block) => block.kind === 'paragraph');
        const plainText = plainTextFromInlines(firstParagraph?.inlines);
        const taskMatch = /^\[([ xX])\]\s*(.*)$/.exec(plainText);
        const text = taskMatch ? taskMatch[2] ?? '' : plainText;
        const checked = taskMatch ? taskMatch[1]?.toLowerCase() === 'x' : null;
        if (firstParagraph) {
          firstParagraph.text = text;
          firstParagraph.inlines = [{ text }];
        }
        items.push({
          text,
          inlines: firstParagraph?.inlines ?? [{ text }],
          checked,
          blocks: itemBlocks,
          line: itemLine,
        });
      }
      blocks.push({
        kind: 'list',
        text: items.map((item) => item.text).join('\n'),
        ordered,
        items,
        line: start,
      });
      continue;
    }

    if (token.type === 'blockquote_open') {
      state.index += 1;
      const children = parseBlockSequence(tokens, state, tokens.length);
      if (tokens[state.index]?.type === 'blockquote_close') {
        state.index += 1;
      }
      blocks.push({
        kind: 'blockquote',
        text: plainTextFromBlocks(children),
        children,
        line: (token.map?.[0] ?? 0) + 1,
      });
      continue;
    }

    if (token.type === 'table_open') {
      const line = (token.map?.[0] ?? 0) + 1;
      state.index += 1;
      const header: string[] = [];
      const rows: string[][] = [];
      let currentRow: string[] = [];
      let inHeader = false;
      while (state.index < tokens.length && tokens[state.index]!.type !== 'table_close') {
        const tableToken = tokens[state.index]!;
        if (tableToken.type === 'thead_open') {
          inHeader = true;
        } else if (tableToken.type === 'thead_close') {
          inHeader = false;
        } else if (tableToken.type === 'tr_open') {
          currentRow = [];
        } else if (tableToken.type === 'tr_close') {
          if (currentRow.length > 0) {
            if (inHeader) {
              header.push(...currentRow);
            } else {
              rows.push(currentRow);
            }
          }
        } else if (
          tableToken.type === 'inline' &&
          currentRow !== undefined
        ) {
          currentRow.push(tableToken.content);
        }
        state.index += 1;
      }
      if (tokens[state.index]?.type === 'table_close') {
        state.index += 1;
      }
      blocks.push({
        kind: 'table',
        text: [header, ...rows].map((row) => row.join(' | ')).join('\n'),
        header,
        rows,
        line,
      });
      continue;
    }

    if (token.type === 'hr') {
      state.index += 1;
      blocks.push({ kind: 'rule', text: '', line: (token.map?.[0] ?? 0) + 1 });
      continue;
    }

    if (token.type === 'html_block' || token.type === 'html_inline') {
      state.index += 1;
      blocks.push({
        kind: 'paragraph',
        text: token.content,
        inlines: [{ text: token.content }],
        line: (token.map?.[0] ?? 0) + 1,
      });
      continue;
    }

    state.index += 1;
  }
  return blocks;
}

function parseInline(token: Token | undefined): OpenSpecInline[] {  if (!token?.children) {
    return token?.content ? [{ text: token.content }] : [];
  }
  const runs: OpenSpecInline[] = [];
  let strong = 0;
  let emphasis = 0;
  let link: string | undefined;
  for (const child of token.children) {
    if (child.type === 'strong_open') {
      strong += 1;
    } else if (child.type === 'strong_close') {
      strong = Math.max(0, strong - 1);
    } else if (child.type === 'em_open') {
      emphasis += 1;
    } else if (child.type === 'em_close') {
      emphasis = Math.max(0, emphasis - 1);
    } else if (child.type === 'link_open') {
      link = child.attrGet('href') ?? undefined;
    } else if (child.type === 'link_close') {
      link = undefined;
    } else if (child.type === 'softbreak' || child.type === 'hardbreak') {
      runs.push({ text: ' ' });
    } else if (child.type === 'code_inline') {
      runs.push({ text: child.content, code: true });
    } else if (child.type === 'text') {
      runs.push({
        text: child.content,
        ...(strong > 0 ? { strong: true } : {}),
        ...(emphasis > 0 ? { emphasis: true } : {}),
        ...(link ? { link } : {}),
      });
    }
  }
  return mergeRuns(runs);
}

function plainTextFromInlines(inlines: OpenSpecInline[] | undefined): string {
  return (inlines ?? []).map((run) => run.text).join('');
}

function mergeRuns(runs: OpenSpecInline[]): OpenSpecInline[] {  const merged: OpenSpecInline[] = [];
  for (const run of runs) {
    const previous = merged[merged.length - 1];
    if (
      previous &&
      previous.strong === run.strong &&
      previous.emphasis === run.emphasis &&
      previous.code === run.code &&
      previous.link === run.link
    ) {
      previous.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function groupSections(blocks: OpenSpecBlock[]): OpenSpecSection {
  const root: OpenSpecSection = { title: '', level: 0, line: 1, blocks: [], children: [] };
  const stack: OpenSpecSection[] = [root];
  for (const block of blocks) {
    if (block.kind === 'heading') {
      const section: OpenSpecSection = {
        title: block.text,
        level: block.level ?? 1,
        line: block.line,
        blocks: [],
        children: [],
      };
      while (stack.length > 1 && stack[stack.length - 1]!.level >= section.level) {
        stack.pop();
      }
      stack[stack.length - 1]!.children.push(section);
      stack.push(section);
    } else {
      stack[stack.length - 1]!.blocks.push(block);
    }
  }
  return root;
}

export function plainTextFromBlocks(blocks: readonly OpenSpecBlock[]): string {
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.kind === 'list' && block.items) {
      for (const item of block.items) {
        parts.push(item.text);
        if (item.blocks.length > 0) {
          parts.push(plainTextFromBlocks(item.blocks));
        }
      }
    } else if (block.kind === 'table') {
      parts.push([block.header ?? [], ...(block.rows ?? [])].map((row) => row.join(' ')).join('\n'));
    } else if (block.kind !== 'rule') {
      parts.push(block.text);
    }
  }
  return parts.filter((part) => part.length > 0).join('\n');
}

export function lastLine(blocks: readonly OpenSpecBlock[], fallback: number): number {
  let line = fallback;
  for (const block of blocks) {
    line = Math.max(line, block.line);
    if (block.children) {
      line = Math.max(line, lastLine(block.children, line));
    }
    if (block.items) {
      for (const item of block.items) {
        line = Math.max(line, item.line, lastLine(item.blocks, line));
      }
    }
  }
  return line;
}

export function overviewSections(sections: readonly OpenSpecSection[]): OpenSpecSection[] {
  return [...sections];
}

export function findSection(
  sections: readonly OpenSpecSection[],
  matcher: (title: string) => boolean,
): OpenSpecSection | undefined {
  for (const section of sections) {
    if (matcher(section.title)) {
      return section;
    }
    const nested = findSection(section.children, matcher);
    if (nested) {
      return nested;
    }
  }
  return undefined;
}

export function collectSections(
  sections: readonly OpenSpecSection[],
  matcher: (title: string) => boolean,
): OpenSpecSection[] {
  const found: OpenSpecSection[] = [];
  for (const section of sections) {
    if (matcher(section.title)) {
      found.push(section);
    }
    found.push(...collectSections(section.children, matcher));
  }
  return found;
}

export function diagnostic(
  path: string,
  message: string,
  line: number | undefined,
  code: string,
  severity: 'warning' | 'error' = 'warning',
): OpenSpecDiagnostic {
  return { path, message, ...(line !== undefined ? { line } : {}), severity, code };
}
