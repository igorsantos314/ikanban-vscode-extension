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
