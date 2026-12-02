import hljs from 'highlight.js/lib/core';
import dart from 'highlight.js/lib/languages/dart';

let registered = false;

function ensureLanguage(): void {
  if (!registered) {
    hljs.registerLanguage('dart', dart);
    registered = true;
  }
}

export function highlightDart(source: string): string {
  ensureLanguage();
  return hljs.highlight(source, { language: 'dart' }).value;
}
