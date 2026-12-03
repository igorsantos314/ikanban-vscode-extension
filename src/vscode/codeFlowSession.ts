import { CodeFlowService } from '../application/codeflow/codeFlowService';
import { CompositeLanguageProviderAdapter } from '../application/codeflow/languageProviderRegistry';
import { DartLanguageProviderAdapter } from '../infrastructure/codeflow/dartLanguageProviderAdapter';
import { TypeScriptLanguageProviderAdapter } from '../infrastructure/codeflow/typescriptLanguageProviderAdapter';
import type { WorkspaceFolderLike } from './workspaceResolver';
import { VscodeDartProviderApi } from './codeFlowVscodeApi';
import { VscodeTypeScriptProviderApi } from './codeFlowTypeScriptApi';

export function createCodeFlowService(folder: WorkspaceFolderLike): CodeFlowService {
  const adapter = new CompositeLanguageProviderAdapter([
    new DartLanguageProviderAdapter(new VscodeDartProviderApi()),
    new TypeScriptLanguageProviderAdapter(new VscodeTypeScriptProviderApi()),
  ]);
  return new CodeFlowService(adapter, folder.name, undefined, folder.uri.toString());
}
