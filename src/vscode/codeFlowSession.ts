import { CodeFlowService } from '../application/codeflow/codeFlowService';
import { DartLanguageProviderAdapter } from '../infrastructure/codeflow/dartLanguageProviderAdapter';
import type { WorkspaceFolderLike } from './workspaceResolver';
import { VscodeDartProviderApi } from './codeFlowVscodeApi';

export function createCodeFlowService(folder: WorkspaceFolderLike): CodeFlowService {
  const adapter = new DartLanguageProviderAdapter(new VscodeDartProviderApi());
  return new CodeFlowService(adapter, folder.name);
}
