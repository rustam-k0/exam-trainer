import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  type Exam, type Grade, type Option, type Question, type QuestionType, type Response,
  QUESTION_TYPES, correctText, exportExam, grade, hasKey, isAnswered, parseExam,
} from './exam'
import { Markdown } from './markdown'
import { CONVERTER_PROMPT } from './prompt'
import { DEMO_EXAM } from './demo'

type Phase = 'edit' | 'run' | 'summary' | 'review'
interface Session {
  exam: Exam
  warnings: string[]
  phase: Phase
  answers: Record<string, Response>
  flags: string[]
  current: number
  startedAt: number | null
  deadline: number | null
  submittedAt: number | null
  manual: Record<string, number>
}
interface Attempt { id: number; title: string; date: number; seconds: number; score: number; max: number; pending: number }

const SESSION_KEY = 'exam-trainer.session.v1'
const HISTORY_KEY = 'exam-trainer.history.v1'
const load = <T,>(key: string, fallback: T): T => {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
const duration = (ms: number) => {
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return [h && `${h} Stunden`, m && `${m} Minuten`, `${sec} Sekunden`].filter(Boolean).join(' ')
}
const dateTime = (t: number) => new Date(t).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const STATUS_LABEL: Record<Grade['status'], string> = {
  correct: 'Richtig', partial: 'Teilweise richtig', incorrect: 'Falsch', unanswered: 'Nicht beantwortet', manual: 'Bewertung erforderlich',
}
const TYPE_LABEL: Record<QuestionType, string> = {
  single: 'Einfachauswahl', multiple: 'Mehrfachauswahl', short: 'Kurzantwort', numeric: 'Numerisch', text: 'Freitext', code: 'Code',
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

/** Final grade incl. self-check points. */
function finalGrade(q: Question, s: Session): Grade {
  const g = grade(q, s.answers[q.id])
  if (g.status !== 'manual') return g
  const m = s.manual[q.id]
  if (m == null) return g
  const max = q.points
  return { status: max != null && m >= max ? 'correct' : m <= 0 ? 'incorrect' : 'partial', score: m, max }
}
function totals(s: Session) {
  let score = 0, max = 0, pending = 0, unscored = 0
  for (const q of s.exam.questions) {
    const g = finalGrade(q, s)
    if (q.points == null) { unscored++; continue }
    max += q.points
    if (g.score == null) pending++
    else score += g.score
  }
  return { score: Math.round(score * 100) / 100, max, pending, unscored }
}

export default function Trainer() {
  const [session, setSession] = useState<Session | null>(() => load<Session | null>(SESSION_KEY, null))
  const [history, setHistory] = useState<Attempt[]>(() => load<Attempt[]>(HISTORY_KEY, []))

  useEffect(() => { session ? localStorage.setItem(SESSION_KEY, JSON.stringify(session)) : localStorage.removeItem(SESSION_KEY) }, [session])
  useEffect(() => { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)) }, [history])

  const update = (patch: Partial<Session>) => setSession((s) => (s ? { ...s, ...patch } : s))

  const current = useRef(session)
  current.current = session
  const submit = () => {
    const s = current.current
    if (!s || s.phase === 'review') return
    const end = Date.now()
    const done: Session = { ...s, phase: 'review', submittedAt: end }
    current.current = done
    setSession(done)
    const id = s.startedAt ?? end
    setHistory((h) => [{ id, title: s.exam.title, date: end, seconds: Math.round((end - id) / 1000), ...totals(done) }, ...h.filter((a) => a.id !== id)].slice(0, 100))
  }

  // Keep the history entry in step with self-check points.
  useEffect(() => {
    if (!session || session.phase !== 'review' || session.startedAt == null) return
    const t = totals(session)
    setHistory((h) => h.map((a) => (a.id === session.startedAt ? { ...a, ...t } : a)))
  }, [session?.manual]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = (exam: Exam, warnings: string[]) =>
    setSession({ exam, warnings, phase: 'edit', answers: {}, flags: [], current: 0, startedAt: null, deadline: null, submittedAt: null, manual: {} })

  return (
    <div className="moodle">
      <header className="topbar">
        <button className="brand" onClick={() => (session?.phase === 'run' || session?.phase === 'summary') ? undefined : setSession(null)} title="Startseite">
          <b>Prüfungstrainer</b>
        </button>
        {session && <span className="crumb">{session.exam.title}</span>}
      </header>
      {!session && <LoadView onLoad={start} history={history} clearHistory={() => setHistory([])} />}
      {session?.phase === 'edit' && (
        <EditView
          session={session}
          onChange={(exam) => update({ exam })}
          onStart={() => {
            const now = Date.now()
            update({ phase: 'run', startedAt: now, deadline: session.exam.durationMinutes ? now + session.exam.durationMinutes * 60000 : null, answers: {}, flags: [], current: 0, manual: {}, submittedAt: null })
          }}
          onBack={() => setSession(null)}
        />
      )}
      {(session?.phase === 'run' || session?.phase === 'summary') && <RunView session={session} update={update} submit={submit} />}
      {session?.phase === 'review' && (
        <ReviewView
          session={session}
          setManual={(id, v) => update({ manual: { ...session.manual, [id]: v } })}
          retry={() => update({ phase: 'edit' })}
          leave={() => setSession(null)}
        />
      )}
    </div>
  )
}

/* ---------- Load ---------- */

function LoadView({ onLoad, history, clearHistory }: { onLoad: (e: Exam, w: string[]) => void; history: Attempt[]; clearHistory: () => void }) {
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [copied, setCopied] = useState(false)
  const [drag, setDrag] = useState(false)

  const accept = (raw: string) => {
    let data: unknown
    try { data = JSON.parse(raw) } catch (e) { setErrors([`Kein gültiges JSON: ${(e as Error).message}`]); return }
    const { exam, errors } = parseExam(data)
    if (!exam) { setErrors(errors); return }
    onLoad(exam, errors)
  }
  const readFile = (f: File | undefined) => { if (f) f.text().then(accept) }

  return (
    <main className="page narrow">
      <h1>Test laden</h1>
      <div
        className={`drop ${drag ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files[0]) }}
      >
        <p>JSON-Datei hierher ziehen oder</p>
        <label className="btn btn-primary">Datei auswählen<input type="file" accept=".json,application/json" hidden onChange={(e) => readFile(e.target.files?.[0])} /></label>
      </div>
      <details className="box">
        <summary>JSON einfügen</summary>
        <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "title": "...", "questions": [...] }' />
        <button className="btn btn-primary" disabled={!text.trim()} onClick={() => accept(text)}>Laden</button>
      </details>
      {errors.length > 0 && <div className="alert alert-danger">{errors.map((e) => <div key={e}>{e}</div>)}</div>}
      <p><button className="btn btn-link" onClick={() => onLoad(DEMO_EXAM, [])}>Beispieltest öffnen</button></p>

      <section className="box">
        <div className="row-between">
          <h2>PDF → JSON (Prompt für ein LLM)</h2>
          <button className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(CONVERTER_PROMPT).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })}>
            {copied ? 'Kopiert' : 'Kopieren'}
          </button>
        </div>
        <p className="muted">PDF zusammen mit diesem Prompt an ein LLM geben, die Antwort als .json speichern und hier laden. Vor dem Start immer prüfen.</p>
        <pre className="prompt">{CONVERTER_PROMPT}</pre>
      </section>

      {history.length > 0 && (
        <section className="box">
          <div className="row-between"><h2>Bisherige Versuche</h2><button className="btn btn-link" onClick={() => confirm('Verlauf löschen?') && clearHistory()}>Verlauf löschen</button></div>
          <table className="generaltable">
            <thead><tr><th>Test</th><th>Datum</th><th>Dauer</th><th>Bewertung</th></tr></thead>
            <tbody>{history.map((a) => (
              <tr key={`${a.id}-${a.date}`}>
                <td>{a.title}</td>
                <td>{new Date(a.date).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td>{clock(a.seconds * 1000)}</td>
                <td>{a.max ? `${fmt(a.score)} / ${fmt(a.max)} (${Math.round((a.score / a.max) * 100)} %)` : '–'}{a.pending ? ` · ${a.pending} offen` : ''}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      )}
    </main>
  )
}

/* ---------- Edit ---------- */

function EditView({ session, onChange, onStart, onBack }: { session: Session; onChange: (e: Exam) => void; onStart: () => void; onBack: () => void }) {
  const { exam, warnings } = session
  const setQ = (i: number, patch: Partial<Question>) => onChange({ ...exam, questions: exam.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) })
  const keyless = exam.questions.filter((q) => !hasKey(q)).length
  const pointless = exam.questions.filter((q) => q.points == null).length
  const [openAll, setOpenAll] = useState(false)

  return (
    <main className="page">
      <div className="row-between">
        <h1>Vor dem Start prüfen</h1>
        <div className="actions">
          <button className="btn btn-secondary" onClick={onBack}>Zurück</button>
          <button className="btn btn-secondary" onClick={() => download(`${exam.title.replace(/[^\w-]+/g, '-').toLowerCase() || 'test'}.json`, exportExam(exam))}>JSON exportieren</button>
          <button className="btn btn-primary" onClick={onStart}>Test starten</button>
        </div>
      </div>
      {warnings.length > 0 && <div className="alert alert-warning"><b>Hinweise beim Import:</b>{warnings.map((w) => <div key={w}>{w}</div>)}</div>}
      <div className="box form-grid">
        <label>Titel<input value={exam.title} onChange={(e) => onChange({ ...exam, title: e.target.value })} /></label>
        <label>Zeitbegrenzung (Minuten, leer = ohne)
          <input type="number" min={1} value={exam.durationMinutes ?? ''} onChange={(e) => onChange({ ...exam, durationMinutes: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <p className="muted span">
          {exam.questions.length} Fragen · {fmt(exam.questions.reduce((s, q) => s + (q.points ?? 0), 0))} Punkte
          {keyless > 0 && ` · ${keyless} ohne Lösung (Selbstkontrolle)`}
          {pointless > 0 && ` · ${pointless} ohne Punkte`}
          {exam.source && ` · Quelle: ${exam.source}`}
        </p>
      </div>
      <p><button className="btn btn-link" onClick={() => setOpenAll((v) => !v)}>{openAll ? 'Alle zuklappen' : 'Alle aufklappen'}</button></p>
      {exam.questions.map((q, i) => (
        <QuestionEditor
          key={`${q.id}-${openAll}`}
          q={q}
          open={openAll}
          onChange={(patch) => setQ(i, patch)}
          onDelete={() => confirm(`Frage ${q.number} löschen?`) && onChange({ ...exam, questions: exam.questions.filter((_, j) => j !== i) })}
        />
      ))}
      <p>
        <button className="btn btn-secondary" onClick={() => {
          const n = exam.questions.length + 1
          let id = `q${n}`; while (exam.questions.some((q) => q.id === id)) id += 'x'
          onChange({ ...exam, questions: [...exam.questions, { id, number: String(n), type: 'text', prompt: '', options: null, points: null, answer: null }] })
        }}>Frage hinzufügen</button>
      </p>
    </main>
  )
}

function QuestionEditor({ q, open, onChange, onDelete }: { q: Question; open: boolean; onChange: (p: Partial<Question>) => void; onDelete: () => void }) {
  const choice = q.type === 'single' || q.type === 'multiple'
  const key = q.answer?.correct
  const keyList = key == null ? [] : Array.isArray(key) ? key : [String(key)]
  const setAnswer = (patch: Partial<NonNullable<Question['answer']>>) =>
    onChange({ answer: { correct: null, tolerance: null, explanation: null, ...q.answer, ...patch } })
  const setOptions = (options: Option[]) => onChange({ options })
  const toggleKey = (id: string) => {
    if (q.type === 'single') setAnswer({ correct: [id] })
    else setAnswer({ correct: keyList.includes(id) ? keyList.filter((k) => k !== id) : [...keyList, id] })
  }

  return (
    <details className="box qedit" open={open}>
      <summary>
        <b>Frage {q.number}</b> <span className="muted">{TYPE_LABEL[q.type]} · {q.points == null ? 'ohne Punkte' : `${fmt(q.points)} P.`}{!hasKey(q) && ' · ohne Lösung'}</span>
        <span className="qedit-preview">{q.prompt.slice(0, 90)}</span>
      </summary>
      <div className="form-grid">
        <label>Nummer<input value={q.number} onChange={(e) => onChange({ number: e.target.value })} /></label>
        <label>Typ
          <select value={q.type} onChange={(e) => {
            const type = e.target.value as QuestionType
            const toChoice = type === 'single' || type === 'multiple'
            onChange({ type, options: toChoice ? q.options ?? [{ id: 'a', text: '' }, { id: 'b', text: '' }] : q.options })
          }}>
            {QUESTION_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </label>
        <label>Punkte<input type="number" step="0.5" value={q.points ?? ''} onChange={(e) => onChange({ points: e.target.value === '' ? null : Number(e.target.value) })} /></label>
        <label className="span">Aufgabentext (Markdown)<textarea rows={5} value={q.prompt} onChange={(e) => onChange({ prompt: e.target.value })} /></label>
        {choice && (
          <div className="span">
            <div className="label">Optionen (Haken = richtig)</div>
            {(q.options ?? []).map((o, j) => (
              <div className="opt-row" key={j}>
                <input type={q.type === 'single' ? 'radio' : 'checkbox'} checked={keyList.includes(o.id)} onChange={() => toggleKey(o.id)} title="richtig" />
                <input className="opt-id" value={o.id} onChange={(e) => setOptions(q.options!.map((x, k) => (k === j ? { ...x, id: e.target.value } : x)))} />
                <input className="grow" value={o.text} onChange={(e) => setOptions(q.options!.map((x, k) => (k === j ? { ...x, text: e.target.value } : x)))} />
                <button className="btn btn-link" onClick={() => setOptions(q.options!.filter((_, k) => k !== j))}>entfernen</button>
              </div>
            ))}
            <button className="btn btn-link" onClick={() => setOptions([...(q.options ?? []), { id: String.fromCharCode(97 + (q.options?.length ?? 0)), text: '' }])}>Option hinzufügen</button>
          </div>
        )}
        {(q.type === 'short' || q.type === 'numeric') && (
          <>
            <label>Richtige Antwort{q.type === 'short' && ' (Alternativen mit | trennen)'}
              <input value={keyList.join(' | ')} onChange={(e) => {
                const parts = e.target.value.split('|').map((s) => s.trim()).filter(Boolean)
                setAnswer({ correct: parts.length ? parts : null })
              }} />
            </label>
            {q.type === 'numeric' && (
              <label>Toleranz<input type="number" step="any" value={q.answer?.tolerance ?? ''} onChange={(e) => setAnswer({ tolerance: e.target.value === '' ? null : Number(e.target.value) })} /></label>
            )}
          </>
        )}
        <label className="span">Musterlösung / Erklärung (wird erst nach der Abgabe gezeigt)
          <textarea rows={3} value={q.answer?.explanation ?? ''} onChange={(e) => setAnswer({ explanation: e.target.value || null })} />
        </label>
      </div>
      <button className="btn btn-link danger" onClick={onDelete}>Frage löschen</button>
    </details>
  )
}

/* ---------- Run ---------- */

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [active])
  return now
}

function RunView({ session, update, submit }: { session: Session; update: (p: Partial<Session>) => void; submit: () => void }) {
  const { exam, answers, flags, current, deadline, startedAt, phase } = session
  const now = useNow(true)
  const remaining = deadline ? deadline - now : null
  const submitted = useRef(false)

  useEffect(() => {
    if (remaining != null && remaining <= 0 && !submitted.current) { submitted.current = true; submit() }
  }, [remaining, submit])

  const q = exam.questions[current]
  const go = (i: number) => { update({ current: i, phase: 'run' }); window.scrollTo(0, 0) }
  const setAnswer = (r: Response) => update({ answers: { ...answers, [q.id]: r } })
  const toggleFlag = (id: string) => update({ flags: flags.includes(id) ? flags.filter((f) => f !== id) : [...flags, id] })
  const last = current === exam.questions.length - 1

  return (
    <main className="page quiz">
      <div className="quiz-main">
        {phase === 'run' ? (
          <>
            <QuestionCard q={q} index={current} response={answers[q.id]} flagged={flags.includes(q.id)} onFlag={() => toggleFlag(q.id)}>
              <AnswerInput q={q} value={answers[q.id]} onChange={setAnswer} />
            </QuestionCard>
            <div className="nav-buttons">
              {current > 0 && <button className="btn btn-secondary" onClick={() => go(current - 1)}>Vorherige Seite</button>}
              <span className="grow" />
              {last
                ? <button className="btn btn-primary" onClick={() => update({ phase: 'summary' })}>Versuch beenden...</button>
                : <button className="btn btn-primary" onClick={() => go(current + 1)}>Nächste Seite</button>}
            </div>
          </>
        ) : (
          <section>
            <h2>{exam.title}</h2>
            <h3>Zusammenfassung des Versuchs</h3>
            <table className="generaltable">
              <thead><tr><th>Frage</th><th>Status</th><th>Punkte</th></tr></thead>
              <tbody>{exam.questions.map((x, i) => (
                <tr key={x.id}>
                  <td><button className="btn btn-link" onClick={() => go(i)}>{flags.includes(x.id) && '⚑ '}{x.number}</button></td>
                  <td>{isAnswered(answers[x.id]) ? 'Antwort gespeichert' : 'Noch nicht beantwortet'}</td>
                  <td>{x.points == null ? '–' : fmt(x.points)}</td>
                </tr>
              ))}</tbody>
            </table>
            <div className="center">
              <button className="btn btn-secondary" onClick={() => go(current)}>Zurück zum Versuch</button>
              {remaining != null && <p>Verbleibende Zeit: {clock(remaining)}</p>}
              <button className="btn btn-primary" onClick={() => {
                const open = exam.questions.filter((x) => !isAnswered(answers[x.id])).length
                if (confirm(`Abgabe? ${open ? `${open} Frage(n) unbeantwortet. ` : ''}Danach können Sie die Antworten nicht mehr ändern.`)) submit()
              }}>Abgabe</button>
            </div>
          </section>
        )}
      </div>
      <aside className="quiz-nav">
        <div className="block">
          <h4>Test-Navigation</h4>
          <div className="qn-grid">
            {exam.questions.map((x, i) => (
              <button key={x.id} title={`Frage ${x.number}`}
                className={`qn ${isAnswered(answers[x.id]) ? 'answered' : ''} ${i === current && phase === 'run' ? 'current' : ''} ${flags.includes(x.id) ? 'flagged' : ''}`}
                onClick={() => go(i)}>{x.number}</button>
            ))}
          </div>
          <button className="btn btn-link" onClick={() => update({ phase: 'summary' })}>Versuch beenden...</button>
        </div>
        <div className={`block timer ${remaining != null && remaining < 60000 ? 'urgent' : ''}`}>
          {remaining != null
            ? <>Verbleibende Zeit <b>{clock(remaining)}</b></>
            : <>Verstrichene Zeit <b>{clock(now - (startedAt ?? now))}</b></>}
        </div>
      </aside>
    </main>
  )
}

function QuestionCard({ q, index, response, flagged, onFlag, grade: g, children }: {
  q: Question; index: number; response?: Response; flagged?: boolean; onFlag?: () => void; grade?: Grade; children: ReactNode
}) {
  return (
    <div className={`que ${g ? g.status : ''}`} id={`q-${index}`}>
      <div className="info">
        <h3>Frage <span className="qno">{q.number}</span></h3>
        <div className="state">{g ? STATUS_LABEL[g.status] : isAnswered(response) ? 'Antwort gespeichert' : 'Noch nicht beantwortet'}</div>
        <div className="grade">
          {g
            ? (g.max == null ? 'Ohne Punkte' : g.score == null ? `Erreichbare Punkte: ${fmt(g.max)}` : `Erreichte Punkte ${fmt(g.score)} von ${fmt(g.max)}`)
            : (q.points == null ? 'Ohne Punkte' : `Erreichbare Punkte: ${fmt(q.points)}`)}
        </div>
        {onFlag && <button className={`flag ${flagged ? 'on' : ''}`} onClick={onFlag}>{flagged ? '⚑ Markierung entfernen' : '⚐ Frage markieren'}</button>}
      </div>
      <div className="content">{children}</div>
    </div>
  )
}

function AnswerInput({ q, value, onChange, readOnly }: { q: Question; value: Response; onChange?: (r: Response) => void; readOnly?: boolean }) {
  const formulation = (body: ReactNode) => <div className="formulation"><Markdown text={q.prompt} />{body}</div>
  if ((q.type === 'single' || q.type === 'multiple') && q.options) {
    const chosen = Array.isArray(value) ? value : value ? [value] : []
    const key = q.answer?.correct
    const keyList = key == null ? [] : Array.isArray(key) ? key : [String(key)]
    return formulation(
      <div className="ablock">
        <div className="prompt-line">{q.type === 'single' ? 'Wählen Sie eine Antwort:' : 'Wählen Sie eine oder mehrere Antworten:'}</div>
        {q.options.map((o, i) => {
          const on = chosen.includes(o.id)
          const mark = readOnly && on ? (keyList.length ? (keyList.includes(o.id) ? 'right' : 'wrong') : '') : ''
          return (
            <label key={o.id} className={`choice ${mark}`}>
              <input
                type={q.type === 'single' ? 'radio' : 'checkbox'} name={q.id} checked={on} disabled={readOnly}
                onChange={() => onChange?.(q.type === 'single' ? o.id : on ? chosen.filter((c) => c !== o.id) : [...chosen, o.id])}
              />
              <span className="letter">{String.fromCharCode(97 + i)}.</span>
              <span className="otext"><Markdown text={o.text} /></span>
              {mark === 'right' && <span className="tick">✓</span>}
              {mark === 'wrong' && <span className="cross">✗</span>}
            </label>
          )
        })}
        {!readOnly && q.type === 'single' && chosen.length > 0 && <button className="btn btn-link" onClick={() => onChange?.(undefined)}>Meine Auswahl löschen</button>}
      </div>,
    )
  }
  const text = typeof value === 'string' ? value : ''
  if (q.type === 'short' || q.type === 'numeric') {
    return formulation(
      <div className="ablock inline">
        <label>Antwort: <input inputMode={q.type === 'numeric' ? 'decimal' : 'text'} value={text} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} /></label>
      </div>,
    )
  }
  return formulation(
    <div className="ablock">
      <textarea
        className={q.type === 'code' ? 'code' : ''} rows={q.type === 'code' ? 14 : 8} value={text} readOnly={readOnly} spellCheck={q.type !== 'code'}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={(e) => {
          if (q.type !== 'code' || e.key !== 'Tab' || readOnly) return
          e.preventDefault()
          const t = e.currentTarget, s = t.selectionStart
          onChange?.(text.slice(0, s) + '  ' + text.slice(t.selectionEnd))
          requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 2 })
        }}
      />
    </div>,
  )
}

/* ---------- Review ---------- */

function ReviewView({ session, setManual, retry, leave }: { session: Session; setManual: (id: string, v: number) => void; retry: () => void; leave: () => void }) {
  const { exam, answers, startedAt, submittedAt } = session
  const t = useMemo(() => totals(session), [session])
  return (
    <main className="page review">
      <table className="generaltable summary">
        <tbody>
          <tr><th>Begonnen am</th><td>{startedAt ? dateTime(startedAt) : '–'}</td></tr>
          <tr><th>Status</th><td>Beendet</td></tr>
          <tr><th>Beendet am</th><td>{submittedAt ? dateTime(submittedAt) : '–'}</td></tr>
          <tr><th>Verbrauchte Zeit</th><td>{startedAt && submittedAt ? duration(submittedAt - startedAt) : '–'}</td></tr>
          <tr><th>Bewertung</th><td><b>{fmt(t.score)}</b> von {fmt(t.max)} ({t.max ? Math.round((t.score / t.max) * 100) : 0} %)
            {t.pending > 0 && <span className="muted"> · {t.pending} Frage(n) noch selbst bewerten</span>}
            {t.unscored > 0 && <span className="muted"> · {t.unscored} ohne Punkte nicht gezählt</span>}
          </td></tr>
        </tbody>
      </table>
      {exam.questions.map((q, i) => {
        const auto = grade(q, answers[q.id])
        const g = finalGrade(q, session)
        const right = correctText(q)
        return (
          <QuestionCard key={q.id} q={q} index={i} grade={g}>
            <AnswerInput q={q} value={answers[q.id]} readOnly />
            <div className="outcome">
              {auto.status === 'manual' && <SelfCheck q={q} value={session.manual[q.id]} onSet={(v) => setManual(q.id, v)} />}
              {right != null && <div className="rightanswer">Die richtige Antwort ist: <Markdown text={right} /></div>}
              {q.answer?.explanation && <div className="generalfeedback"><Markdown text={q.answer.explanation} /></div>}
              {right == null && !q.answer?.explanation && <div className="muted">Keine Lösung in der Quelle angegeben.</div>}
            </div>
          </QuestionCard>
        )
      })}
      <div className="center actions">
        <button className="btn btn-secondary" onClick={leave}>Anderen Test laden</button>
        <button className="btn btn-primary" onClick={retry}>Neuer Versuch</button>
      </div>
    </main>
  )
}

function SelfCheck({ q, value, onSet }: { q: Question; value: number | undefined; onSet: (v: number) => void }) {
  const max = q.points
  return (
    <div className="selfcheck">
      <b>Selbstkontrolle:</b>
      {max != null ? (
        <>
          <button className={`btn btn-small ${value === max ? 'on' : ''}`} onClick={() => onSet(max)}>Richtig</button>
          <button className={`btn btn-small ${value != null && value > 0 && value < max ? 'on' : ''}`} onClick={() => onSet(Math.round((max / 2) * 2) / 2)}>Teilweise</button>
          <button className={`btn btn-small ${value === 0 ? 'on' : ''}`} onClick={() => onSet(0)}>Falsch</button>
          <label>Punkte <input type="number" min={0} max={max} step={0.5} value={value ?? ''} onChange={(e) => e.target.value !== '' && onSet(Math.min(max, Math.max(0, Number(e.target.value))))} /> / {fmt(max)}</label>
        </>
      ) : <span className="muted">Frage ohne Punkte – nur zur eigenen Kontrolle.</span>}
    </div>
  )
}
