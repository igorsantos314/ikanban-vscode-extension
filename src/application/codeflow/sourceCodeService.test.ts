import { describe, expect, it } from 'vitest';
import type { CodeFlowNode } from '../../shared/codeflow';
import { SourceCodeService, isRangeValid } from './sourceCodeService';
import {
  FakeLanguageProviderAdapter,
  range,
  symbol,
  textDocument,
} from '../../test/helpers/codeflow';

function node(overrides: Partial<CodeFlowNode> = {}): CodeFlowNode {
  return {
    id: 'node-1',
    sessionId: 'session-1',
    workspaceId: 'workspace-1',
    name: 'register',
    qualifiedName: 'Payment.register',
    ownerName: 'Payment',
    kind: 'method',
    uri: 'file:///workspace/lib/payment.dart',
    relativePath: 'lib/payment.dart',
    language: 'dart',
    range: range(0, 0, 2, 1),
    selectionRange: range(0, 2, 0, 10),
    snapshot: '1',
    external: false,
    sdk: false,
    generated: false,
    expansion: 'notLoaded',
    ...overrides,
  };
}

describe('SourceCodeService', () => {
  it('returns the complete source for a valid range', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument(
        'file:///workspace/lib/payment.dart',
        ['Future<void> register() async {', '  await repo.save();', '}'].join('\n'),
      ),
    );
    const service = new SourceCodeService(adapter);

    const source = await service.load(node({ range: range(0, 0, 2, 1) }));

    expect(source.unavailable).toBeUndefined();
    expect(source.startLine).toBe(1);
    expect(source.endLine).toBe(3);
    expect(source.text).toContain('await repo.save();');
  });

  it('falls back to a document symbol when the stored range is stale', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const symbolValue = symbol({
      name: 'register',
      qualifiedName: 'Payment.register',
      range: range(1, 0, 3, 1),
      selectionRange: range(1, 2, 1, 10),
    });
    adapter.documentSymbolsResults = [symbolValue];
    const service = new SourceCodeService(adapter);

    const source = await service.load(
      node({ range: range(80, 0, 81, 1), selectionRange: range(1, 2, 1, 10) }),
    );

    expect(source.unavailable).toBeUndefined();
    expect(source.startLine).toBe(2);
    expect(source.text).toContain('await useCase.call();');
  });

  it('reports an unavailable source instead of guessing an invalid range', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documentSymbolsResults = [];
    const service = new SourceCodeService(adapter);

    const source = await service.load(node({ range: range(90, 0, 91, 1) }));

    expect(source.unavailable).toMatch(/stale|resolve safely/i);
    expect(source.text).toBe('');
  });

  it('reports an unavailable source when the document cannot be opened', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documents.clear();
    const service = new SourceCodeService(adapter);

    const source = await service.load(node());

    expect(source.unavailable).toMatch(/could not be opened/i);
    expect(source.text).toBe('');
  });

  it('marks a large symbol as too large without truncating it', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument('file:///workspace/lib/payment.dart', 'x'.repeat(100)),
    );
    const service = new SourceCodeService(adapter, 10);

    const source = await service.load(node({ range: range(0, 0, 0, 100) }));

    expect(source.tooLarge).toBe(true);
    expect(source.text).toBe('');
    expect(source.unavailable).toMatch(/too large/i);
  });

  it('reads the current document content, including unsaved edits', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const service = new SourceCodeService(adapter);
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument(
        'file:///workspace/lib/payment.dart',
        ['Future<void> register() {', '  final value = 1;', '}'].join('\n'),
      ),
    );
    const source = await service.load(node({ range: range(0, 0, 2, 1) }));
    expect(source.text).toContain('final value = 1;');

    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument(
        'file:///workspace/lib/payment.dart',
        ['Future<void> register() {', '  final value = 2;', '}'].join('\n'),
      ),
    );
    const updated = await service.load(node({ range: range(0, 0, 2, 1) }));
    expect(updated.text).toContain('final value = 2;');
  });

  it('preserves CRLF and Unicode content from the document', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const text = 'Future<void> ação() {\r\n  await repositório.salvar();\r\n}';
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument('file:///workspace/lib/payment.dart', text),
    );
    const service = new SourceCodeService(adapter);

    const source = await service.load(node({ range: range(0, 0, 2, 1) }));

    expect(source.text).toContain('\r\n');
    expect(source.text).toContain('ação');
  });

  it('revalidates a range when the document version changed', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument(
        'file:///workspace/lib/payment.dart',
        ['// moved', 'Future<void> register() {', '  return;', '}'].join('\n'),
        2,
      ),
    );
    adapter.documentSymbolsResults = [
      symbol({
        name: 'register',
        qualifiedName: 'Payment.register',
        range: range(1, 0, 3, 1),
        selectionRange: range(1, 15, 1, 23),
      }),
    ];
    const service = new SourceCodeService(adapter);

    const source = await service.load(
      node({
        range: range(0, 0, 2, 1),
        selectionRange: range(0, 15, 0, 23),
        documentVersion: 1,
      }),
    );

    expect(source.documentVersion).toBe(2);
    expect(source.resolvedRange?.startLine).toBe(1);
    expect(source.text).toContain('Future<void> register()');
  });

  it('does not use a call-site range as the callee source', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument(
        'file:///workspace/lib/payment.dart',
        ['Future<void> register() {', '  await repo.save();', '}'].join('\n'),
      ),
    );
    adapter.documentSymbolsResults = [
      symbol({
        name: 'register',
        qualifiedName: 'Payment.register',
        range: range(0, 0, 2, 1),
        selectionRange: range(0, 15, 0, 23),
      }),
    ];
    const service = new SourceCodeService(adapter);

    const source = await service.load(
      node({
        range: range(1, 8, 1, 18),
        selectionRange: range(0, 15, 0, 23),
      }),
    );

    expect(source.resolvedRange?.startLine).toBe(0);
    expect(source.startLine).toBe(1);
    expect(source.text).toContain('Future<void> register()');
    expect(source.text).toContain('await repo.save();');
    expect(source.text.trimEnd().endsWith('}')).toBe(true);
  });

  it('records the requested and resolved ranges', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    adapter.documents.set(
      'file:///workspace/lib/payment.dart',
      textDocument(
        'file:///workspace/lib/payment.dart',
        ['Future<void> register() {', '  await repo.save();', '}'].join('\n'),
      ),
    );
    const service = new SourceCodeService(adapter);
    const requested = range(0, 0, 2, 1);

    const source = await service.load(node({ range: requested }));

    expect(source.requestedRange).toEqual(requested);
    expect(source.resolvedRange).toEqual(requested);
    expect(source.documentVersion).toBe(1);
  });

  it('validates ranges consistently', () => {
    expect(isRangeValid(range(0, 0, 1, 0), { lineCount: 2 })).toBe(true);
    expect(isRangeValid(range(2, 0, 3, 0), { lineCount: 2 })).toBe(false);
    expect(isRangeValid(range(1, 0, 0, 0), { lineCount: 2 })).toBe(false);
    expect(isRangeValid(range(-1, 0, 0, 0), { lineCount: 2 })).toBe(false);
  });
});
