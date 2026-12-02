export interface DartUriClassification {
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

export function classifyDartUri(
  uri: string,
  workspaceRootPaths: readonly string[],
  generatedSuffixes: readonly string[] = DEFAULT_GENERATED_DART_SUFFIXES,
): DartUriClassification {
  const scheme = schemeOf(uri);
  const path = pathOf(uri);
  const sdk =
    scheme === 'dart' ||
    /(^|\/)(dart-sdk|flutter)(\/|$)/i.test(path) ||
    /\.pub-cache[\\/]hosted[\\/]pub\.dev[\\/]flutter/i.test(path);
  const generated = generatedSuffixes.some((suffix) =>
    path.toLowerCase().endsWith(suffix.toLowerCase()),
  );
  const inWorkspace = workspaceRootPaths.some((root) => {
    const normalized = root.replace(/\\/g, '/').replace(/\/+$/, '');
    return normalized.length > 0 && (path === normalized || path.startsWith(`${normalized}/`));
  });
  return {
    external: !inWorkspace && !sdk,
    sdk,
    generated,
  };
}

export function isReadableCodeFlowUri(uri: string): boolean {
  const scheme = schemeOf(uri);
  return scheme === 'file' || scheme === 'untitled' || scheme === 'vscode-remote';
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
