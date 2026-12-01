const ACRONYMS = new Set(['api', 'cli', 'ui', 'ux', 'id', 'url', 'http', 'https', 'json', 'yaml', 'sdd']);

export function displayName(identifier: string): string {
  const parts = identifier
    .replace(/\\/g, '/')
    .split('/')
    .filter((part) => part.length > 0 && part !== 'spec.md' && part !== 'spec');
  const last = parts[parts.length - 1] ?? identifier;
  return last
    .split(/[-_\s]+/)
    .filter((part) => part.length > 0)
    .map((part) =>
      ACRONYMS.has(part.toLowerCase())
        ? part.toUpperCase()
        : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join(' ');
}

export function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return slug || 'element';
}

export function capabilityKey(capabilityPath: string): string {
  return `capability:${capabilityPath}`;
}

export function requirementKey(
  documentPath: string,
  title: string,
  ordinal?: number,
): string {
  const suffix = ordinal && ordinal > 1 ? `-${ordinal}` : '';
  return `requirement:${documentPath}#${slugify(title)}${suffix}`;
}

export function scenarioKey(
  documentPath: string,
  requirementTitle: string,
  scenarioTitle: string,
  ordinal?: number,
): string {
  const suffix = ordinal && ordinal > 1 ? `-${ordinal}` : '';
  return `scenario:${documentPath}#${slugify(requirementTitle)}/${slugify(scenarioTitle)}${suffix}`;
}

export function changeKey(changeName: string): string {
  return `change:${changeName}`;
}

export function artifactKey(changeName: string, artifactName: string): string {
  return `artifact:${changeName}#${artifactName}`;
}

export function deltaRequirementKey(
  changeName: string,
  capabilityPath: string,
  title: string,
  ordinal?: number,
): string {
  const suffix = ordinal && ordinal > 1 ? `-${ordinal}` : '';
  return `delta:${changeName}:${capabilityPath}#${slugify(title)}${suffix}`;
}

export function normalizeSemanticText(value: string): string {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/[*_`~]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
    .toLowerCase();
}
