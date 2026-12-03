import type { CodeFlowService } from '../application/codeflow/codeFlowService';
import type { CodeFlowWorkspaceInfo } from '../shared/codeflow';
import { isPathInside } from '../application/codeflow/projectPaths';
import { createCodeFlowService } from './codeFlowSession';
import { CodeFlowProjectService } from './codeFlowProjectService';
import { ManualRelationshipStore } from '../application/codeflow/manualRelationships';
import type { WorkspaceFolderLike } from './workspaceResolver';

export class CodeFlowWorkspaceRegistry {
  private readonly services = new Map<string, CodeFlowService>();
  private readonly sessionOwners = new Map<string, string>();
  readonly project: CodeFlowProjectService;
  readonly manualRelationships = new ManualRelationshipStore();

  constructor(
    private readonly folders: readonly WorkspaceFolderLike[],
    private readonly defaultWorkspaceId: string,
  ) {
    this.project = new CodeFlowProjectService(folders, defaultWorkspaceId);
  }

  get defaultService(): CodeFlowService {
    return this.serviceForWorkspace(this.defaultWorkspaceId);
  }

  workspaces(): CodeFlowWorkspaceInfo[] {
    return this.project.listWorkspaces();
  }

  serviceForWorkspace(workspaceId?: string): CodeFlowService {
    const id = workspaceId ?? this.defaultWorkspaceId;
    const folder = this.folders.find((candidate) => candidate.uri.toString() === id);
    if (!folder) {
      throw new Error('The requested workspace folder is not authorized.');
    }
    const existing = this.services.get(id);
    if (existing) {
      return existing;
    }
    const service = createCodeFlowService(folder);
    this.services.set(id, service);
    return service;
  }

  serviceForSession(sessionId: string): CodeFlowService | undefined {
    const workspaceId = this.sessionOwners.get(sessionId);
    return workspaceId ? this.services.get(workspaceId) : undefined;
  }

  rememberSession(sessionId: string, workspaceId?: string): void {
    this.sessionOwners.set(sessionId, workspaceId ?? this.defaultWorkspaceId);
  }

  workspaceForUri(uri: string): WorkspaceFolderLike | undefined {
    const path = uri.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '');
    return this.folders.find((folder) => isPathInside(folder.uri.path, path));
  }

  allServices(): CodeFlowService[] {
    for (const folder of this.folders) {
      if (!this.services.has(folder.uri.toString())) {
        this.serviceForWorkspace(folder.uri.toString());
      }
    }
    return [...this.services.values()];
  }

  reset(): void {
    for (const service of this.services.values()) {
      service.reset();
    }
    this.sessionOwners.clear();
    this.manualRelationships.clear();
  }

  dispose(): void {
    for (const service of this.services.values()) {
      service.dispose();
    }
    this.services.clear();
    this.sessionOwners.clear();
    this.manualRelationships.clear();
  }
}
