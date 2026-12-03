import hljs from 'highlight.js/lib/core';
import dart from 'highlight.js/lib/languages/dart';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import type { CodeFlowLanguage } from '../../shared/codeflow';

let registered = false;

function ensureLanguages(): void {
  if (registered) {
    return;
  }
  hljs.registerLanguage('dart', dart);
  hljs.registerLanguage('typescript', typescript);
  hljs.registerLanguage('javascript', javascript);
  registered = true;
}

export function highlightSource(source: string, language: CodeFlowLanguage): string {
  ensureLanguages();
  const grammar =
    language === 'typescript' || language === 'typescriptreact'
      ? 'typescript'
      : language === 'javascript' || language === 'javascriptreact'
        ? 'javascript'
        : 'dart';
  try {
    return hljs.highlight(source, { language: grammar }).value;
  } catch {
    return escapeHtml(source);
  }
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function highlightDart(source: string): string {
  return highlightSource(source, 'dart');
}
