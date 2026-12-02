import { describe, expect, it } from 'vitest';
import { classifyDartUri, isReadableCodeFlowUri } from './classify';

describe('Dart URI classification', () => {
  it('treats files under a workspace root as workspace code', () => {
    expect(classifyDartUri('file:///workspace/app/lib/main.dart', ['/workspace/app'])).toEqual({
      external: false,
      sdk: false,
      generated: false,
    });
  });

  it('classifies external packages, SDK files and generated files', () => {
    expect(
      classifyDartUri('file:///home/user/.pub-cache/hosted/pub.dev/pkg/lib/a.dart', [
        '/workspace/app',
      ]).external,
    ).toBe(true);
    expect(
      classifyDartUri('file:///opt/flutter/packages/flutter/lib/src/widgets.dart', [
        '/workspace/app',
      ]).sdk,
    ).toBe(true);
    expect(
      classifyDartUri('file:///workspace/app/lib/payment.g.dart', ['/workspace/app']).generated,
    ).toBe(true);
    expect(
      classifyDartUri('file:///workspace/app/lib/payment.freezed.dart', ['/workspace/app'])
        .generated,
    ).toBe(true);
    expect(
      classifyDartUri('file:///workspace/app/lib/payment.custom.dart', ['/workspace/app'], [
        '.custom.dart',
      ]).generated,
    ).toBe(true);
  });

  it('supports multiple workspace roots and prefix boundaries', () => {
    expect(
      classifyDartUri('file:///work/app/lib/a.dart', ['/work/app', '/other']).external,
    ).toBe(false);
    expect(
      classifyDartUri('file:///work/application/lib/a.dart', ['/work/app']).external,
    ).toBe(true);
    expect(
      classifyDartUri('vscode-remote://ssh-remote+host/work/app/lib/a.dart', ['/work/app'])
        .external,
    ).toBe(false);
  });

  it('accepts local and untitled documents only', () => {
    expect(isReadableCodeFlowUri('file:///workspace/lib/a.dart')).toBe(true);
    expect(isReadableCodeFlowUri('untitled:Untitled-1')).toBe(true);
    expect(isReadableCodeFlowUri('https://example.com/a.dart')).toBe(false);
    expect(isReadableCodeFlowUri('vscode-remote://ssh-remote+host/workspace/a.dart')).toBe(true);
  });
});
