import type {
  CodeFlowManualRelationship,
  CodeFlowSymbolLocation,
} from '../../shared/codeflow';

/**
 * Session-scoped manual cross-project relationships. They are navigation aids,
 * never call edges or runtime execution traces.
 */
export class ManualRelationshipStore {
  private readonly relationships = new Map<string, CodeFlowManualRelationship>();

  bind(
    from: CodeFlowSymbolLocation,
    to: CodeFlowSymbolLocation,
  ): CodeFlowManualRelationship {
    const existing = [...this.relationships.values()].find(
      (relationship) =>
        relationship.from.uri === from.uri &&
        relationship.from.name === from.name &&
        relationship.to.uri === to.uri &&
        relationship.to.name === to.name,
    );
    if (existing) {
      return existing;
    }
    const relationship: CodeFlowManualRelationship = {
      id: `manual:${from.uri}:${from.name}:${to.uri}:${to.name}`,
      from,
      to,
      label: 'manual',
      createdAt: new Date().toISOString(),
    };
    this.relationships.set(relationship.id, relationship);
    return relationship;
  }

  list(): CodeFlowManualRelationship[] {
    return [...this.relationships.values()];
  }

  remove(id: string): boolean {
    return this.relationships.delete(id);
  }

  clear(): void {
    this.relationships.clear();
  }
}
