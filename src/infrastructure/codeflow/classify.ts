import type { CodeFlowLanguage } from '../../shared/codeflow';

export interface CodeFlowUriClassification {
  external: boolean;
  sdk: boolean;
  generated: boolean;
}

export const DEFAULT_GENERATED_DART_SUFFIXES = [
  '.g.dart',
  '.freezed.dart',
  '.mocks.dart',
  '.config.dart',
] as const;

export const DEFAULT_GENERATED_TYPESCRIPT_SUFFIXES = [
  '.d.ts',
  '.generated.ts',
  '.gen.ts',
  '.generated.tsx',
  '.generated.js',
  '.gen.js',
] as const;

export function classifyCodeFlowUri(
  uri: string,
  workspaceRootPaths: readonly string[],
  language: CodeFlowLanguage,
  options: {
    dartGeneratedSuffixes?: readonly string[];
    typescriptGeneratedSuffixes?: readonly string[];
  } = {},
): CodeFlowUriClassification {
  const scheme = schemeOf(uri);
  const path = pathOf(uri);
  const dartGenerated = options.dartGeneratedSuffixes ?? DEFAULT_GENERATED_DART_SUFFIXES;
  const tsGenerated =
    options.typescriptGeneratedSuffixes ?? DEFAULT_GENERATED_TYPESCRIPT_SUFFIXES;
  const generatedSuffixes =
    language === 'dart'
      ? dartGenerated
      : language === 'typescript' ||
          language === 'typescriptreact' ||
          language === 'javascript' ||
          language === 'javascriptreact'
        ? tsGenerated
        : [];
  const sdk =
    language === 'dart'
      ? scheme === 'dart' ||
        /(^|\/)(dart-sdk|flutter)(\/|$)/i.test(path) ||
        /\.pub-cache[\\/]hosted[\\/]pub\.dev[\\/]flutter/i.test(path)
      : /(^|\/)typescript[\\/]lib[\\/]/i.test(path);
  const generated = generatedSuffixes.some((suffix) =>
    path.toLowerCase().endsWith(suffix.toLowerCase()),
  );
  const inWorkspace = workspaceRootPaths.some((root) => {
    const normalized = root.replace(/\\/g, '/').replace(/\/+$/, '');
    return normalized.length > 0 && (path === normalized || path.startsWith(`${normalized}/`));
  });
  const dependency =
    /(^|\/)node_modules(\/|$)/i.test(path) ||
    /(^|\/)\.pub-cache(\/|$)/i.test(path) ||
    /(^|\/)\.dart_tool(\/|$)/i.test(path);
  return {
    external: dependency || (!inWorkspace && !sdk),
    sdk,
    generated,
  };
}

export function classifyDartUri(
  uri: string,
  workspaceRootPaths: readonly string[],
  generatedSuffixes: readonly string[] = DEFAULT_GENERATED_DART_SUFFIXES,
): CodeFlowUriClassification {
  return classifyCodeFlowUri(uri, workspaceRootPaths, 'dart', {
    dartGeneratedSuffixes: generatedSuffixes,
  });
}

export function isReadableCodeFlowUri(uri: string): boolean {
  const scheme = schemeOf(uri);
  return scheme === 'file' || scheme === 'untitled' || scheme === 'vscode-remote';
}

export function languageIdFromPath(path: string): CodeFlowLanguage | undefined {
  const lower = path.toLowerCase().split('?')[0] ?? '';
  if (lower.endsWith('.dart')) {
    return 'dart';
  }
  if (lower.endsWith('.ts') || lower.endsWith('.mts') || lower.endsWith('.cts')) {
    return 'typescript';
  }
  if (lower.endsWith('.tsx')) {
    return 'typescriptreact';
  }
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) {
    return 'javascript';
  }
  if (lower.endsWith('.jsx')) {
    return 'javascriptreact';
  }
  return undefined;
}

export function supportedLanguageId(languageId: string): CodeFlowLanguage | undefined {
  switch (languageId) {
    case 'dart':
    case 'typescript':
    case 'typescriptreact':
    case 'javascript':
    case 'javascriptreact':
      return languageId;
    default:
      return undefined;
  }
}

function schemeOf(uri: string): string {
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(uri);
  return match ? match[1]!.toLowerCase() : '';
}

function pathOf(uri: string): string {
  const scheme = schemeOf(uri);
  if (!scheme) {
    return uri.replace(/\\/g, '/');
  }
  const withoutScheme = uri.slice(uri.indexOf(':') + 1).replace(/^\/\//, '');
  const slash = withoutScheme.indexOf('/');
  if (scheme === 'file' || slash >= 0) {
    return (slash >= 0 ? withoutScheme.slice(slash) : `/${withoutScheme}`).replace(/\\/g, '/');
  }
  return withoutScheme.replace(/\\/g, '/');
}
