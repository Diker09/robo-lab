import { Tex } from '../../ui/Tex';
import { splitMath, type Block } from './pack';

/** Texto con fórmulas entre $…$. El texto se muestra tal cual (React lo escapa); las fórmulas, con KaTeX. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {splitMath(text).map((part, i) => (part.math ? <Tex key={i} math={part.s} /> : <span key={i}>{part.s}</span>))}
    </>
  );
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'p':
            return <p key={i}><RichText text={b.text} /></p>;
          case 'note':
            return <p key={i} className="lesson-note"><RichText text={b.text} /></p>;
          case 'math':
            return <Tex key={i} block math={b.tex} />;
          case 'pre':
            return <pre key={i} className="pre-block">{b.text}</pre>;
          case 'list':
            return <ul key={i}>{b.items.map((it, j) => <li key={j}><RichText text={it} /></li>)}</ul>;
          case 'image':
            return (
              <figure key={i} className="fig pack-image">
                <img src={b.src} alt={b.alt} loading="lazy" />
                {b.caption && <figcaption><RichText text={b.caption} /></figcaption>}
              </figure>
            );
          case 'table':
            return (
              <div key={i} className="table-wrap">
                <table className="data-table">
                  {b.head && <thead><tr>{b.head.map((h, j) => <th key={j}><RichText text={h} /></th>)}</tr></thead>}
                  <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}><RichText text={c} /></td>)}</tr>)}</tbody>
                </table>
              </div>
            );
        }
      })}
    </>
  );
}
