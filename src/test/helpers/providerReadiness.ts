import * as vscode from 'vscode';

/**
 * Waits for a provider to answer a known call-hierarchy request.
 *
 * Uses observable provider responses and bounded polling instead of a fixed
 * sleep. Throws with the provider/VS Code versions when the deadline expires.
 */
export async function waitForCallHierarchy(
  uri: vscode.Uri,
  position: vscode.Position,
  timeoutMs = 15000,
): Promise<vscode.CallHierarchyItem[]> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  for (;;) {
    try {
      const items = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>(
        'vscode.prepareCallHierarchy',
        uri,
        position,
      );
      if (items && items.length > 0) {
        return items;
      }
    } catch (error) {
      lastError = error;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `Language provider did not answer call hierarchy within ${timeoutMs}ms. ` +
          `VS Code ${vscode.version}; ${String(lastError ?? 'no items returned')}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
