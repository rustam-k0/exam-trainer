import { Fragment, type ReactNode } from 'react'

/** Tiny, safe Markdown subset: code fences, tables, paragraphs, `code`, **bold**. */
function inline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 1) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.startsWith('**') && part.endsWith('**') && part.length > 3) return <strong key={i}>{part.slice(2, -2)}</strong>
    return <Fragment key={i}>{part}</Fragment>
  })
}

function block(text: string, key: number): ReactNode {
  const lines = text.split('\n')
  if (lines.every((l) => l.trim().startsWith('|'))) {
    const rows = lines
      .filter((l) => !/^\s*\|?\s*:?-{2,}/.test(l))
      .map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
    return (
      <table key={key}>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (i === 0 ? <th key={j}>{inline(c)}</th> : <td key={j}>{inline(c)}</td>))}</tr>)}</tbody>
      </table>
    )
  }
  return <p key={key}>{lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l)}</Fragment>)}</p>
}

export function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = []
  text.split(/```/).forEach((chunk, i) => {
    if (i % 2 === 1) {
      out.push(<pre key={`c${i}`}><code>{chunk.replace(/^[\w+-]*\n/, '').replace(/\n$/, '')}</code></pre>)
    } else {
      chunk.split(/\n\s*\n/).filter((p) => p.trim()).forEach((p, j) => out.push(block(p.replace(/^\n+|\n+$/g, ''), i * 1000 + j)))
    }
  })
  return <div className="md">{out}</div>
}
