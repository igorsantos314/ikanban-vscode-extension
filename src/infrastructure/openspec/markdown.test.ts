import { describe, expect, it } from 'vitest';
import { parseMarkdown, plainTextFromBlocks } from './markdown';

describe('parseMarkdown', () => {
  it('preserves headings, paragraphs, lists, tables and inline formatting', () => {
    const parsed = parseMarkdown(`# Title

A **bold** and *soft* paragraph with [link](https://example.com).

- one
- two

| Name | Value |
|---|---|
| a | 1 |
`);
    expect(parsed.sections[0]?.title).toBe('Title');
    const paragraph = parsed.blocks.find((block) => block.kind === 'paragraph');
    expect(paragraph?.text).toContain('bold');
    expect(paragraph?.inlines?.some((run) => run.strong)).toBe(true);
    expect(paragraph?.inlines?.some((run) => run.emphasis)).toBe(true);
    const list = parsed.blocks.find((block) => block.kind === 'list');
    expect(list?.items).toHaveLength(2);
    const table = parsed.blocks.find((block) => block.kind === 'table');
    expect(table?.header).toEqual(['Name', 'Value']);
    expect(table?.rows).toEqual([['a', '1']]);
  });

  it('does not turn headings inside fenced code into sections', () => {
    const parsed = parseMarkdown(`# Real

\`\`\`ts
# not a heading
\`\`\`
`);
    expect(parsed.sections.map((section) => section.title)).toEqual(['Real']);
    expect(plainTextFromBlocks(parsed.blocks)).toContain('# not a heading');
  });

  it('keeps line numbers and unknown sections', () => {
    const parsed = parseMarkdown(`# Document

## Unknown thing

Content.
`);
    expect(parsed.sections[0]?.children[0]?.title).toBe('Unknown thing');
    expect(parsed.sections[0]?.children[0]?.line).toBe(3);
  });

  it('parses task list checkboxes', () => {
    const parsed = parseMarkdown(`- [x] done
- [ ] pending
`);
    const list = parsed.blocks[0];
    expect(list?.items?.[0]?.checked).toBe(true);
    expect(list?.items?.[1]?.checked).toBe(false);
    expect(list?.items?.[0]?.text).toBe('done');
  });
});
