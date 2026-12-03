import { workspace } from 'vscode';
import type { UriLike } from '../application/ports';
import type { WorkspaceFolderLike } from './workspaceResolver';
import { BoardService } from '../application/boardService';
import { OpenSpecService } from '../application/openspec/openspecService';
import { VscodeWorkspaceFileSystem } from '../infrastructure/fs/vscodeFileSystem';
import { YamlFileStore } from '../infrastructure/fs/yamlFileStore';
import { OpenSpecReviewStore } from '../infrastructure/openspec/reviewStore';
import { buildOpenSpecProject } from '../infrastructure/openspec/project';
import { OpenSpecParseCache } from '../infrastructure/openspec/parseCache';
import { scanOpenSpec } from '../infrastructure/openspec/scanner';
import { YamlBoardRepository } from '../infrastructure/repositories/yamlBoardRepository';
import { YamlTaskRepository } from '../infrastructure/repositories/yamlTaskRepository';
import { SystemClock, UuidGenerator } from '../infrastructure/system';
import type { CodeFlowService } from '../application/codeflow/codeFlowService';
import { CodeFlowWorkspaceRegistry } from './codeFlowWorkspaceRegistry';

export interface BoardSession {
  rootUri: UriLike;
  rootName: string;
  store: YamlFileStore;
  service: BoardService;
  openspec: OpenSpecService;
  codeFlow: CodeFlowService;
  codeFlowWorkspaces: CodeFlowWorkspaceRegistry;
}

export function createBoardSession(folder: WorkspaceFolderLike): BoardSession {
  const fs = new VscodeWorkspaceFileSystem();
  const store = new YamlFileStore(fs);
  const ikanbanUri = fs.joinPath(folder.uri, '.ikanban');
  const board = new YamlBoardRepository(fs, store, ikanbanUri);
  const tasks = new YamlTaskRepository(fs, store, board);
  const service = new BoardService({
    board,
    tasks,
    clock: new SystemClock(),
    ids: new UuidGenerator(),
    workspaceName: folder.name,
  });
  const reviewStore = new OpenSpecReviewStore(fs, folder.uri, folder.uri.toString());
  const parseCache = new OpenSpecParseCache();
  const openspec = new OpenSpecService({
    loadModel: async () =>
      buildOpenSpecProject(await scanOpenSpec(fs, folder.uri), parseCache),
    reviewStore,
    clock: new SystemClock(),
  });
  const folders: WorkspaceFolderLike[] =
    workspace.workspaceFolders?.map((entry) => ({
      name: entry.name,
      uri: entry.uri,
    })) ?? [folder];
  const codeFlowWorkspaces = new CodeFlowWorkspaceRegistry(
    folders,
    folder.uri.toString(),
  );
  return {
    rootUri: folder.uri,
    rootName: folder.name,
    store,
    service,
    openspec,
    codeFlow: codeFlowWorkspaces.defaultService,
    codeFlowWorkspaces,
  };
}
