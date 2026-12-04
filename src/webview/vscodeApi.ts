export interface VsCodeApiLike {
  postMessage(message: unknown): void;
  getState?(): unknown;
  setState?(state: unknown): void;
}

interface VsCodeGlobal {
  acquireVsCodeApi?: () => VsCodeApiLike;
}

let acquired: VsCodeApiLike | undefined;
let attempted = false;

/**
 * `acquireVsCodeApi` can only be called once per webview. Cache the instance so
 * the board client and the view-state adapter share it.
 */
export function acquireWebviewApi(): VsCodeApiLike | undefined {
  if (!attempted) {
    attempted = true;
    const acquire = (globalThis as typeof globalThis & VsCodeGlobal).acquireVsCodeApi;
    if (acquire) {
      try {
        acquired = acquire();
      } catch {
        acquired = undefined;
      }
    }
  }
  return acquired;
}

export function setWebviewApiForTests(api: VsCodeApiLike | undefined): void {
  acquired = api;
  attempted = true;
}

export function resetWebviewApiForTests(): void {
  acquired = undefined;
  attempted = false;
}
