import type { OpenSpecBlock, OpenSpecInline } from '../../shared/openspec';

const NORMATIVE = /\b(SHALL NOT|MUST NOT|SHALL|MUST|SHOULD|MAY)\b/g;

export function MarkdownBlocks({
  blocks,
  highlightNormative = false,
}: {
  blocks: readonly OpenSpecBlock[];
  highlightNormative?: boolean;
}) {
  return (
    <div className="os-blocks">
      {blocks.map((block, index) => (
        <MarkdownBlock
          key={`${block.kind}-${block.line}-${index}`}
          block={block}
          highlightNormative={highlightNormative}
        />
      ))}
    </div>
  );
}

function MarkdownBlock({
  block,
  highlightNormative,
}: {
  block: OpenSpecBlock;
  highlightNormative: boolean;
}) {
  switch (block.kind) {
    case 'heading': {
      const level = Math.min(6, Math.max(1, block.level ?? 2));
      const content = (
        <InlineRuns
          runs={block.inlines ?? [{ text: block.text }]}
          highlight={highlightNormative}
        />
      );
      const className = 'os-block-heading';
      if (level === 1) {
        return <h1 className={className}>{content}</h1>;
      }
      if (level === 2) {
        return <h2 className={className}>{content}</h2>;
      }
      if (level === 3) {
        return <h3 className={className}>{content}</h3>;
      }
      if (level === 4) {
        return <h4 className={className}>{content}</h4>;
      }
      if (level === 5) {
        return <h5 className={className}>{content}</h5>;
      }
      return <h6 className={className}>{content}</h6>;
    }
    case 'paragraph':
      return (
        <p className="os-block-paragraph">
          <InlineRuns runs={block.inlines ?? [{ text: block.text }]} highlight={highlightNormative} />
        </p>
      );
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul';
      return (
        <List className="os-block-list">
          {(block.items ?? []).map((item, index) => (
            <li key={`${item.line}-${index}`} className="os-block-list-item">
              {item.checked !== null ? (
                <input
                  type="checkbox"
                  checked={item.checked}
                  readOnly
                  disabled
                  aria-label={item.checked ? 'Completed task' : 'Pending task'}
                />
              ) : null}
              <span>
                <InlineRuns
                  runs={item.inlines.length > 0 ? item.inlines : [{ text: item.text }]}
                  highlight={highlightNormative}
                />
              </span>
              {item.blocks.length > 0 ? (
                <MarkdownBlocks blocks={item.blocks} highlightNormative={highlightNormative} />
              ) : null}
            </li>
          ))}
        </List>
      );
    }
    case 'code':
      return (
        <pre className="os-block-code">
          <code>{block.text}</code>
        </pre>
      );
    case 'blockquote':
      return (
        <blockquote className="os-block-quote">
          <MarkdownBlocks blocks={block.children ?? []} highlightNormative={highlightNormative} />
        </blockquote>
      );
    case 'table':
      return (
        <div className="os-table-wrap">
          <table className="os-table">
            <thead>
              <tr>
                {(block.header ?? []).map((cell, index) => (
                  <th key={index}>{cell}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(block.rows ?? []).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'rule':
      return <hr className="os-block-rule" />;
    default:
      return null;
  }
}

function InlineRuns({
  runs,
  highlight,
}: {
  runs: readonly OpenSpecInline[];
  highlight: boolean;
}) {
  return (
    <>
      {runs.map((run, index) => {
        const content = highlight ? <NormativeText text={run.text} /> : run.text;
        if (run.code) {
          return <code key={index}>{content}</code>;
        }
        if (run.link && isSafeLink(run.link)) {
          return (
            <a key={index} href={run.link} target="_blank" rel="noreferrer">
              {run.strong ? <strong>{content}</strong> : content}
            </a>
          );
        }
        if (run.strong) {
          return <strong key={index}>{content}</strong>;
        }
        if (run.emphasis) {
          return <em key={index}>{content}</em>;
        }
        return <span key={index}>{content}</span>;
      })}
    </>
  );
}

function NormativeText({ text }: { text: string }) {
  const parts = text.split(NORMATIVE);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className="os-normative">
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function isSafeLink(link: string): boolean {
  return /^(https?:|#|\/)/i.test(link) || !/^[a-z][a-z0-9+.-]*:/i.test(link);
}
