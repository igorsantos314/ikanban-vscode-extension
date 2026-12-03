import { describe, expect, it } from 'vitest';
import {
  classifyCodeFlowUri,
  classifyDartUri,
  isReadableCodeFlowUri,
  languageIdFromPath,
  supportedLanguageId,
} from './classify';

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

describe('TypeScript and JavaScript classification', () => {
  it('treats workspace TypeScript as workspace code and node_modules as external', () => {
    expect(
      classifyCodeFlowUri(
        'file:///workspace/app/src/payment.ts',
        ['/workspace/app'],
        'typescript',
      ),
    ).toEqual({ external: false, sdk: false, generated: false });
    expect(
      classifyCodeFlowUri(
        'file:///workspace/app/node_modules/fastify/index.js',
        ['/workspace/app'],
        'javascript',
      ).external,
    ).toBe(true);
  });

  it('classifies TypeScript library files as SDK code', () => {
    expect(
      classifyCodeFlowUri(
        'file:///opt/vscode/extensions/typescript-language-features/node_modules/typescript/lib/lib.es2022.d.ts',
        ['/workspace/app'],
        'typescript',
      ).sdk,
    ).toBe(true);
  });

  it('classifies generated and declaration files by language', () => {
    expect(
      classifyCodeFlowUri(
        'file:///workspace/app/src/generated/client.generated.ts',
        ['/workspace/app'],
        'typescript',
      ).generated,
    ).toBe(true);
    expect(
      classifyCodeFlowUri(
        'file:///workspace/app/src/types/global.d.ts',
        ['/workspace/app'],
        'typescript',
      ).generated,
    ).toBe(true);
    expect(
      classifyCodeFlowUri(
        'file:///workspace/app/src/client.gen.js',
        ['/workspace/app'],
        'javascript',
      ).generated,
    ).toBe(true);
  });

  it('supports custom generated suffixes for TypeScript and JavaScript', () => {
    expect(
      classifyCodeFlowUri(
        'file:///workspace/app/src/client.custom.ts',
        ['/workspace/app'],
        'typescript',
        { typescriptGeneratedSuffixes: ['.custom.ts'] },
      ).generated,
    ).toBe(true);
  });

  it('maps extension fallbacks and supported language IDs', () => {
    expect(languageIdFromPath('/workspace/src/a.ts')).toBe('typescript');
    expect(languageIdFromPath('/workspace/src/a.mts')).toBe('typescript');
    expect(languageIdFromPath('/workspace/src/a.cts')).toBe('typescript');
    expect(languageIdFromPath('/workspace/src/a.tsx')).toBe('typescriptreact');
    expect(languageIdFromPath('/workspace/src/a.js')).toBe('javascript');
    expect(languageIdFromPath('/workspace/src/a.mjs')).toBe('javascript');
    expect(languageIdFromPath('/workspace/src/a.cjs')).toBe('javascript');
    expect(languageIdFromPath('/workspace/src/a.jsx')).toBe('javascriptreact');
    expect(languageIdFromPath('/workspace/src/a.md')).toBeUndefined();
    expect(supportedLanguageId('typescriptreact')).toBe('typescriptreact');
    expect(supportedLanguageId('python')).toBeUndefined();
  });

  it('does not treat every file outside the first root as external', () => {
    expect(
      classifyCodeFlowUri(
        'file:///workspace/other-package/src/a.ts',
        ['/workspace/app', '/workspace/other-package'],
        'typescript',
      ).external,
    ).toBe(false);
  });
});
