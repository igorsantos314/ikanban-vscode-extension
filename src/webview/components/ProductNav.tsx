import type { ProductArea } from '../areaPersistence';

export type { ProductArea };

export function ProductNav({
  active,
  onChange,
}: {
  active: ProductArea;
  onChange(area: ProductArea): void;
}) {
  return (
    <nav className="product-nav" aria-label="iKanban areas">
      <button
        type="button"
        className={`product-nav-item ${active === 'board' ? 'product-nav-item-active' : ''}`}
        aria-pressed={active === 'board'}
        onClick={() => onChange('board')}
        title="Kanban board"
      >
        <BoardIcon />
        <span>Board</span>
      </button>
      <button
        type="button"
        className={`product-nav-item ${active === 'openSpec' ? 'product-nav-item-active' : ''}`}
        aria-pressed={active === 'openSpec'}
        onClick={() => onChange('openSpec')}
        title="OpenSpec Explorer"
      >
        <SpecIcon />
        <span>OpenSpec</span>
      </button>
      <button
        type="button"
        className={`product-nav-item ${active === 'codeFlow' ? 'product-nav-item-active' : ''}`}
        aria-pressed={active === 'codeFlow'}
        onClick={() => onChange('codeFlow')}
        title="Code Flow Explorer"
      >
        <FlowIcon />
        <span>Code Flow</span>
      </button>
    </nav>
  );
}

function BoardIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" />
      <path d="M5.5 5v6M8 5v6M10.5 5v6" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function FlowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none">
      <circle cx="3" cy="8" r="2" stroke="currentColor" />
      <circle cx="13" cy="4" r="2" stroke="currentColor" />
      <circle cx="13" cy="12" r="2" stroke="currentColor" />
      <path d="M5 8h2c1.5 0 2-1 2-2V6c0-1 .5-2 2-2M7 8c1.5 0 2 1 2 2v0c0 1 .5 2 2 2" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

function SpecIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none">
      <path
        d="M3 2.5h6l3 3v8H3z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
      <path d="M9 2.5v3h3M5 8h5M5 10.5h3" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}
