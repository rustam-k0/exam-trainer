import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  type Exam, type Grade, type Option, type Question, type QuestionType, type Response,
  QUESTION_TYPES, correctText, exportExam, grade, hasKey, isAnswered,
} from './exam'
import { restoreSample } from './demo'
import { Markdown } from './markdown'
import { Help, LoadView, type HelpTopic } from './home'
import { Icon } from './visuals'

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
const fmt = (n: number) => n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const questionCount = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`
const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
const duration = (ms: number) => {
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return [h && `${h} hr`, m && `${m} min`, `${sec} sec`].filter(Boolean).join(' ')
}
const dateTime = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const STATUS_LABEL: Record<Grade['status'], string> = {
  correct: 'Correct', partial: 'Partially correct', incorrect: 'Incorrect', unanswered: 'Not answered', manual: 'Requires grading',
}
const TYPE_LABEL: Record<QuestionType, string> = {
  single: 'Single choice', multiple: 'Multiple choice', short: 'Short answer', numeric: 'Numerical', text: 'Written response', code: 'Code',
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
  const [session, setSession] = useState<Session | null>(() => {
    const saved = load<Session | null>(SESSION_KEY, null)
    return saved ? { ...saved, exam: restoreSample(saved.exam) } : null
  })
  const [history, setHistory] = useState<Attempt[]>(() => load<Attempt[]>(HISTORY_KEY, []))

  const [dialog, setDialog] = useState<HelpTopic | 'history' | 'submit' | 'discard' | null>(null)
  const [storageError, setStorageError] = useState(false)
  const phase = session?.phase
  const active = phase === 'run' || phase === 'summary'
  const close = () => setDialog(null)
  const home = () => {
    if (active || phase === 'edit') setDialog('discard')
    else if (session) setSession(null)
    else window.scrollTo(0, 0)
  }

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
      else localStorage.removeItem(SESSION_KEY)
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
      setStorageError(false)
    } catch { setStorageError(true) }
  }, [session, history])

  const step = !session ? 'Home' : phase === 'edit' ? 'Quiz setup' : phase === 'review' ? 'Attempt review'
    : phase === 'summary' ? 'Summary' : `Question ${session.current + 1} of ${session.exam.questions.length}`
  useEffect(() => {
    document.title = step + ' · Exam Trainer'
    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
  }, [step, phase])

  const update = (patch: Partial<Session>) => setSession((s) => (s ? { ...s, ...patch } : s))

  const current = useRef(session)
  current.current = session
  const submit = () => {
    const s = current.current
    if (!s || s.phase === 'review') return
    const end = Math.min(Date.now(), s.deadline ?? Infinity)
    const done: Session = { ...s, phase: 'review', submittedAt: end }
    current.current = done
    close()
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
        <nav aria-label="Main navigation">
          <button className="brand" title={active ? 'Leave quiz' : 'Home'} onClick={home} aria-haspopup={active || phase === 'edit' ? 'dialog' : undefined}>
            <Icon name="test" size={31}/>Exam Trainer
            {active && <Icon name="exit" size={17}/>}
          </button>
          {!active && <button aria-label="History" onClick={() => setDialog('history')}><Icon name="history" size={18}/><span>History</span></button>}
          <button className="help" aria-label="Help" onClick={() => setDialog('help')}><Icon name="help"/><span>Help</span></button>
        </nav>
      </header>
      {storageError && <div role="alert" className="alert alert-warning">Couldn’t save changes in this browser. You may lose them if you reload the page.</div>}
      {!session && <LoadView onLoad={start} help={setDialog} />}
      {session?.phase === 'review' && <ExamHeader exam={session.exam}/>}
      {session?.phase === 'edit' && (
        <EditView
          session={session}
          onChange={(exam) => update({ exam })}
          onStart={() => {
            const now = Date.now()
            update({ phase: 'run', startedAt: now, deadline: session.exam.durationMinutes ? now + session.exam.durationMinutes * 60000 : null, answers: {}, flags: [], current: 0, manual: {}, submittedAt: null })
          }}
          onBack={home}
        />
      )}
      {(session?.phase === 'run' || session?.phase === 'summary') && <RunView session={session} update={update} submit={submit} confirmSubmit={() => setDialog('submit')} storageError={storageError} />}
      {session?.phase === 'review' && (
        <ReviewView
          session={session}
          setManual={(id, v) => update({ manual: { ...session.manual, [id]: v } })}
          retry={() => update({ phase: 'edit' })}
          leave={() => setSession(null)}
        />
      )}
      {dialog === 'history' && <Modal title="Previous attempts" close={close} wide>
        {history.length === 0 ? <p>Your results will appear here after you submit your first quiz.</p> : <>
          <div className="table-scroll"><table className="generaltable">
            <thead><tr><th>Quiz</th><th>Date</th><th>Duration</th><th>Score</th></tr></thead>
            <tbody>{history.map((a) => (
              <tr key={a.id}>
                <td>{a.title}</td>
                <td>{new Date(a.date).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td>{clock(a.seconds * 1000)}</td>
                <td>{a.max ? `${fmt(a.score)} / ${fmt(a.max)} (${Math.round((a.score / a.max) * 100)}%)` : '–'}{a.pending ? ` · ${a.pending} pending` : ''}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <button className="btn btn-link danger" onClick={() => confirm('Delete all saved results?') && setHistory([])}>Clear history</button>
        </>}
      </Modal>}
      {dialog === 'discard' && <Modal title={active ? 'Leave this quiz?' : 'Close this quiz?'} close={close}>
        <p>{active
          ? 'Your answers and flags will be discarded. This attempt won’t be submitted or added to your history.'
          : 'Export the quiz as JSON first if you want to keep your changes.'}</p>
        <div className="actions">
          <button className="btn btn-secondary" onClick={close}>Cancel</button>
          <button className="btn btn-discard" onClick={() => { close(); setSession(null) }}>{active ? 'Leave quiz' : 'Close quiz'}</button>
        </div>
      </Modal>}
      {dialog === 'submit' && session && <Modal title="Submit your attempt?" close={close}>
        <p>Unanswered questions: <b>{session.exam.questions.filter(q => !isAnswered(session.answers[q.id])).length}</b>. You won’t be able to change your answers after submitting.</p>
        <div className="actions"><button className="btn btn-secondary" onClick={close}>Cancel</button>
          <button className="btn btn-primary" onClick={submit}>Submit all and finish</button></div>
      </Modal>}
      {(dialog === 'help' || dialog === 'pdf' || dialog === 'privacy') && <Modal title="Exam Trainer help" close={close}>
        {active && session?.deadline && <div className="alert alert-warning">The quiz timer is still running.</div>}
        <Help topic={dialog}/>
      </Modal>}
    </div>
  )
}

function Modal({ title, children, close, wide }: { title: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={close} className={wide ? 'wide' : ''}>
    <div className="row-between"><h2 id="modal-title">{title}</h2><button className="icon-btn" aria-label="Close" onClick={close}><Icon name="close"/></button></div>
    {children}
  </dialog>
}

/* ---------- Edit ---------- */

function EditView({ session, onChange, onStart, onBack }: { session: Session; onChange: (e: Exam) => void; onStart: () => void; onBack: () => void }) {
  const { exam, warnings } = session
  const setQ = (i: number, patch: Partial<Question>) => onChange({ ...exam, questions: exam.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) })
  const manual = exam.questions.filter((q) => q.type === 'text' || q.type === 'code' || !hasKey(q)).length
  const pointless = exam.questions.filter((q) => q.points == null).length
  const [openAll, setOpenAll] = useState(false)

  return (
    <main tabIndex={-1} className="page edit">
      <div className="row-between">
        <h1>Quiz setup</h1>
        <div className="actions">
          <button className="btn btn-link" onClick={onBack}>Back</button>
          <button className="btn btn-secondary" onClick={() => download(`${exam.title.replace(/[^\w-]+/g, '-').toLowerCase() || 'test'}.json`, exportExam(exam))}><Icon name="download" size={17}/>Export JSON</button>
          <button className="btn btn-primary" disabled={!exam.questions.length || (exam.durationMinutes != null && exam.durationMinutes <= 0)} onClick={onStart}>Start quiz<Icon name="next" size={18}/></button>
        </div>
      </div>
      {warnings.length > 0 && <div className="alert alert-warning"><b>Import warnings</b>{warnings.map((w) => <div key={w}>{w}</div>)}</div>}
      <div className="box form-grid">
        <label>Title<input value={exam.title} onChange={(e) => onChange({ ...exam, title: e.target.value })} /></label>
        <label>Time limit (minutes)
          <input type="number" min={0} step="any" placeholder="No limit" value={exam.durationMinutes ?? ''} onChange={(e) => onChange({ ...exam, durationMinutes: e.target.value ? Number(e.target.value) : null })} />
        </label>
        <p className="muted span">
          {questionCount(exam.questions.length)}
          {pointless < exam.questions.length && ` · ${fmt(exam.questions.reduce((s, q) => s + (q.points ?? 0), 0))} points`}
          {manual > 0 && ` · ${manual} to mark yourself`}
          {pointless > 0 && ` · ${pointless} ungraded`}
          {exam.source && <><br/>Source: {exam.source}</>}
          {exam.durationMinutes != null && <><br/>{exam.durationMinutes <= 0 ? 'Enter a positive time limit or leave it blank.' : 'Your answers are submitted when time runs out.'}</>}
        </p>
      </div>
      <div className="row-between"><h2>Edit questions</h2><button className="btn btn-link" onClick={() => setOpenAll((v) => !v)}>{openAll ? 'Collapse all' : 'Expand all'}</button></div>
      {exam.questions.map((q, i) => (
        <QuestionEditor
          key={`${q.id}-${openAll}`}
          q={q}
          open={openAll}
          onChange={(patch) => setQ(i, patch)}
          onDelete={() => confirm(`Delete question ${q.number}?`) && onChange({ ...exam, questions: exam.questions.filter((_, j) => j !== i) })}
        />
      ))}
      <p>
        <button className="btn btn-secondary" onClick={() => {
          const n = exam.questions.length + 1
          let id = `q${n}`; while (exam.questions.some((q) => q.id === id)) id += 'x'
          onChange({ ...exam, questions: [...exam.questions, { id, number: String(n), type: 'text', prompt: '', options: null, points: null, answer: null }] })
        }}>Add question</button>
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
        <b>Question {q.number}</b> <span className="muted">{TYPE_LABEL[q.type]} · {q.points == null ? 'ungraded' : `${fmt(q.points)} pts`}{!hasKey(q) && ' · no answer key'}</span>
        <span className="qedit-preview">{q.prompt.slice(0, 90)}</span>
      </summary>
      <div className="form-grid">
        <label>Number<input value={q.number} onChange={(e) => onChange({ number: e.target.value })} /></label>
        <label>Type
          <select value={q.type} onChange={(e) => {
            const type = e.target.value as QuestionType
            const toChoice = type === 'single' || type === 'multiple'
            onChange({ type, options: toChoice ? q.options ?? [{ id: 'a', text: '' }, { id: 'b', text: '' }] : q.options })
          }}>
            {QUESTION_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </label>
        <label>Points<input type="number" step="0.5" value={q.points ?? ''} onChange={(e) => onChange({ points: e.target.value === '' ? null : Number(e.target.value) })} /></label>
        <label className="span">Question text (Markdown)<textarea rows={5} value={q.prompt} onChange={(e) => onChange({ prompt: e.target.value })} /></label>
        {choice && (
          <div className="span">
            <div className="label">Options (select the correct answers)</div>
            {(q.options ?? []).map((o, j) => (
              <div className="opt-row" key={j}>
                <input type={q.type === 'single' ? 'radio' : 'checkbox'} checked={keyList.includes(o.id)} onChange={() => toggleKey(o.id)} title="Correct answer" />
                <input aria-label={`ID for option ${j + 1}`} className="opt-id" value={o.id} onChange={(e) => setOptions(q.options!.map((x, k) => (k === j ? { ...x, id: e.target.value } : x)))} />
                <input aria-label={`Text for option ${j + 1}`} className="grow" value={o.text} onChange={(e) => setOptions(q.options!.map((x, k) => (k === j ? { ...x, text: e.target.value } : x)))} />
                <button className="btn btn-link" onClick={() => setOptions(q.options!.filter((_, k) => k !== j))}>Remove</button>
              </div>
            ))}
            <button className="btn btn-link" onClick={() => setOptions([...(q.options ?? []), { id: String.fromCharCode(97 + (q.options?.length ?? 0)), text: '' }])}>Add option</button>
          </div>
        )}
        {(q.type === 'short' || q.type === 'numeric') && (
          <>
            <label>Correct answer{q.type === 'short' && ' (separate alternatives with |)'}
              <input value={keyList.join(' | ')} onChange={(e) => {
                const parts = e.target.value.split('|').map((s) => s.trim()).filter(Boolean)
                setAnswer({ correct: parts.length ? parts : null })
              }} />
            </label>
            {q.type === 'numeric' && (
              <label>Tolerance<input type="number" step="any" value={q.answer?.tolerance ?? ''} onChange={(e) => setAnswer({ tolerance: e.target.value === '' ? null : Number(e.target.value) })} /></label>
            )}
          </>
        )}
        <label className="span">Model answer or explanation (shown after submission)
          <textarea rows={3} value={q.answer?.explanation ?? ''} onChange={(e) => setAnswer({ explanation: e.target.value || null })} />
        </label>
      </div>
      <button className="btn btn-link danger" onClick={onDelete}>Delete question</button>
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

function ExamHeader({ exam, children }: { exam: Exam; children?: ReactNode }) {
  return <div className="exam-header page">
    <h1><Icon name="test" size={32}/>{exam.title.trim() || 'Untitled quiz'}</h1>
    {children}
  </div>
}

const compactNav = '(max-width: 960px)'

function QuizNav({ session, go, finish }: {
  session: Session; go: (i: number) => void; finish?: () => void
}) {
  const { exam, answers, current, flags, phase } = session
  const [expanded, setExpanded] = useState(() => !window.matchMedia(compactNav).matches)
  useEffect(() => {
    const media = window.matchMedia(compactNav)
    const sync = () => setExpanded(!media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  const review = phase === 'review'
  const answered = exam.questions.filter(q => isAnswered(answers[q.id])).length
  const count = exam.questions.length
  const jump = (i: number) => {
    if (window.matchMedia(compactNav).matches) setExpanded(false)
    go(i)
  }
  const nextFlag = exam.questions.findIndex((q, i) => i > current && flags.includes(q.id))
  const symbol = { correct: '✓', partial: '◐', incorrect: '✕', manual: '?', unanswered: '–' }
  return <aside className="quiz-nav" aria-label="Quiz navigation">
    <button className="drawer-toggle" aria-label="Quiz navigation" title={expanded ? 'Collapse navigation' : 'Expand navigation'} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <span>Quiz navigation</span><Icon name="panel"/>
    </button>
    <div hidden={!expanded}>
      <div className="progress-label">{answered} of {count} answered</div>
      <progress aria-label="Questions answered" value={answered} max={count} />
      <div className="qn-grid">
        {exam.questions.map((q, i) => {
          const status = review ? finalGrade(q, session).status : null
          const done = isAnswered(answers[q.id])
          const flagged = flags.includes(q.id)
          const label = status ? STATUS_LABEL[status] : done ? 'Answered' : 'Unanswered'
          const title = `Question ${q.number} · ${label}${flagged ? ' · Flagged' : ''}`
          return <button key={q.id} title={title} aria-label={title} aria-current={phase === 'run' && current === i ? 'step' : undefined}
            className={`qn ${status ?? (done ? 'answered' : '')} ${flagged ? 'flagged' : ''}`}
            onClick={() => jump(i)}>
            {q.number}{status && <small>{symbol[status]}</small>}
          </button>
        })}
      </div>
      {flags.length > 0 && !review && <button className="marked" title="Go to next flagged question"
        onClick={() => jump(nextFlag >= 0 ? nextFlag : exam.questions.findIndex(q => flags.includes(q.id)))}>
        <Icon name="flag" size={15}/>{flags.length} flagged<Icon name="next" size={15}/>
      </button>}
      {finish && <button className="btn btn-link" onClick={finish}>Finish attempt…<Icon name="next" size={16}/></button>}
    </div>
  </aside>
}

function RunView({ session, update, submit, confirmSubmit, storageError }: {
  session: Session; update: (p: Partial<Session>) => void; submit: () => void; confirmSubmit: () => void; storageError: boolean
}) {
  const { exam, answers, flags, current, deadline, startedAt, phase } = session
  const [hideTime, setHideTime] = useState(false)
  const now = useNow(true)
  const remaining = deadline ? deadline - now : null
  const submitted = useRef(false)

  useEffect(() => {
    if (remaining != null && remaining <= 0 && !submitted.current) { submitted.current = true; submit() }
  }, [remaining, submit])

  const q = exam.questions[current]
  const go = (i: number) => {
    update({ current: i, phase: 'run' })
    if (i === current) window.scrollTo(0, 0)
  }
  const finish = () => update({ phase: 'summary' })
  const setAnswer = (r: Response) => update({ answers: { ...answers, [q.id]: r } })
  const toggleFlag = (id: string) => update({ flags: flags.includes(id) ? flags.filter((f) => f !== id) : [...flags, id] })
  const last = current === exam.questions.length - 1

  return (
    <>
      <ExamHeader exam={exam}>
        <button aria-expanded={!hideTime} onClick={() => setHideTime(!hideTime)} className={`timer ${remaining != null && remaining < 60000 ? 'urgent' : ''}`}>
          <Icon name="clock" size={18}/>
          <span>{remaining == null ? 'Time elapsed' : 'Time left'}</span>
          {!hideTime && <b role="timer">{clock(remaining ?? now - (startedAt ?? now))}</b>}
          <span className="timer-toggle">{hideTime ? 'Show' : 'Hide'}</span>
        </button>
      </ExamHeader>
      <main tabIndex={-1} className={phase === 'run' ? 'page quiz attempt' : 'page attempt-summary'}>
        {phase === 'run' && <QuizNav session={session} go={go} finish={last ? undefined : finish}/>}
        <div className="quiz-main">
          {phase === 'run' ? (
            <>
              <QuestionCard key={q.id} q={q} index={current} response={answers[q.id]} flagged={flags.includes(q.id)} onFlag={() => toggleFlag(q.id)} storageError={storageError}>
                <AnswerInput q={q} value={answers[q.id]} onChange={setAnswer} />
              </QuestionCard>
              <div className="nav-buttons">
                {current > 0 && <button className="btn btn-secondary" onClick={() => go(current - 1)}><Icon name="back" size={17}/>Previous page</button>}
                <span className="grow" />
                {last
                  ? <button className="btn btn-primary" onClick={finish}>Finish attempt…</button>
                  : <button className="btn btn-primary" onClick={() => go(current + 1)}>Next page<Icon name="next" size={17}/></button>}
              </div>
            </>
          ) : (
            <section>
              <h2>Summary of attempt</h2>
              <table className="generaltable question-list">
                <thead><tr><th>Question</th><th>Status</th><th>Points</th></tr></thead>
                <tbody>{exam.questions.map((x, i) => (
                  <tr key={x.id}>
                    <td><button className="btn btn-link" aria-label={`Question ${x.number}${flags.includes(x.id) ? ', flagged' : ''}`} onClick={() => go(i)}>{flags.includes(x.id) && <Icon name="flag" size={16}/>}{x.number}</button></td>
                    <td>{isAnswered(answers[x.id]) ? (storageError ? 'Answered' : 'Answer saved') : 'Not yet answered'}</td>
                    <td>{x.points == null ? '–' : fmt(x.points)}<Icon name="next" size={16}/></td>
                  </tr>
                ))}</tbody>
              </table>
              <div className="actions center">
                <button className="btn btn-secondary" onClick={() => go(current)}>Return to attempt</button>
                <button className="btn btn-primary" onClick={confirmSubmit}>Submit</button>
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  )
}

function QuestionCard({ q, index, response, flagged, onFlag, storageError, grade: g, children }: {
  q: Question; index: number; response?: Response; flagged?: boolean; storageError?: boolean; onFlag?: () => void; grade?: Grade; children: ReactNode
}) {
  return (
    <div tabIndex={-1} className={`que ${g ? g.status : ''}`} id={`q-${index}`}>
      <div className="info">
        <h2>Question <span className="qno">{q.number}</span></h2>
        <div className="state" role="status">{g ? STATUS_LABEL[g.status] : isAnswered(response) ? (storageError ? 'Answered' : 'Answer saved') : 'Not yet answered'}</div>
        <div className="grade">
          {g
            ? (g.max == null ? 'Ungraded' : g.score == null ? `Marked out of ${fmt(g.max)}` : `Score ${fmt(g.score)} out of ${fmt(g.max)}`)
            : (q.points == null ? 'Ungraded' : `Marked out of ${fmt(q.points)}`)}
        </div>
        {onFlag && <button className={`flag ${flagged ? 'on' : ''}`} aria-pressed={flagged} onClick={onFlag}><Icon name="flag" size={16}/>{flagged ? 'Remove flag' : 'Flag question'}</button>}
        {!onFlag && flagged && <span className="marked"><Icon name="flag" size={15}/>Flagged</span>}
      </div>
      <div className="content">{children}</div>
    </div>
  )
}

function AnswerInput({ q, value, onChange, readOnly }: { q: Question; value: Response; onChange?: (r: Response) => void; readOnly?: boolean }) {
  const allowTab = useRef(false)
  const formulation = (body: ReactNode) => <div className="formulation"><Markdown text={q.prompt} />{body}</div>
  if ((q.type === 'single' || q.type === 'multiple') && q.options) {
    const chosen = Array.isArray(value) ? value : value ? [value] : []
    const key = q.answer?.correct
    const keyList = key == null ? [] : Array.isArray(key) ? key : [String(key)]
    return formulation(
      <fieldset className="ablock">
        {!readOnly && <legend className="prompt-line">{q.type === 'single' ? 'Select one:' : 'Select one or more:'}</legend>}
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
        {!readOnly && q.type === 'single' && chosen.length > 0 && <button className="btn btn-link" onClick={() => onChange?.(undefined)}>Clear my choice</button>}
      </fieldset>,
    )
  }
  const text = typeof value === 'string' ? value : ''
  if (q.type === 'short' || q.type === 'numeric') {
    return formulation(
      <div className="ablock inline">
        <label>Answer: <input inputMode={q.type === 'numeric' ? 'decimal' : 'text'} value={text} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} /></label>
      </div>,
    )
  }
  return formulation(
    <div className="ablock written-answer">
      <textarea
        aria-label={`Answer to question ${q.number}`}
        className={q.type === 'code' ? 'code' : ''} rows={q.type === 'code' ? 14 : 8} value={text} readOnly={readOnly} spellCheck={q.type !== 'code'}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={(e) => {
          if (q.type !== 'code' || readOnly) return
          const escape = allowTab.current
          allowTab.current = e.key === 'Escape'
          if (e.key !== 'Tab' || e.shiftKey || escape) return
          e.preventDefault()
          const t = e.currentTarget, s = t.selectionStart
          onChange?.(text.slice(0, s) + '  ' + text.slice(t.selectionEnd))
          requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = s + 2 })
        }}
      />
      {q.type === 'code' && !readOnly && <small>Press Tab to indent. Press Esc, then Tab to leave the editor.</small>}
    </div>,
  )
}

/* ---------- Review ---------- */

function ReviewView({ session, setManual, retry, leave }: { session: Session; setManual: (id: string, v: number) => void; retry: () => void; leave: () => void }) {
  const { exam, answers, startedAt, submittedAt } = session
  const t = useMemo(() => totals(session), [session])
  return (
    <main tabIndex={-1} className="page quiz review">
      <QuizNav session={session} go={(i) => {
        requestAnimationFrame(() => {
          const card = document.getElementById('q-' + i)
          card?.focus({ preventScroll: true })
          card?.scrollIntoView()
        })
      }}/>
      <div className="quiz-main">
        <table className="generaltable summary">
          <tbody>
            <tr><th>Started</th><td>{startedAt ? dateTime(startedAt) : '–'}</td></tr>
            <tr><th>Completed</th><td>{submittedAt ? dateTime(submittedAt) : '–'}</td></tr>
            <tr><th>Duration</th><td>{startedAt && submittedAt ? duration(submittedAt - startedAt) : '–'}</td></tr>
            <tr><th>Score</th><td>{t.max ? <><b>{fmt(t.score)}</b> out of {fmt(t.max)} ({Math.round((t.score / t.max) * 100)}%)</> : 'Ungraded'}
              {t.pending > 0 && <span className="muted"> · {questionCount(t.pending)} left to mark</span>}
              {t.unscored > 0 && t.unscored < exam.questions.length && <span className="muted"> · {t.unscored} ungraded and excluded</span>}
            </td></tr>
          </tbody>
        </table>
        {exam.questions.map((q, i) => {
          const auto = grade(q, answers[q.id])
          const g = finalGrade(q, session)
          const right = correctText(q)
          // Keep alternative short answers and numerical tolerances available in review.
          const correctChoice = auto.status === 'correct' && (q.type === 'single' || q.type === 'multiple')
          const showAnswer = right != null && !correctChoice
          const showFeedback = auto.status === 'manual' || right == null || showAnswer || q.answer?.explanation
          return (
            <QuestionCard key={q.id} q={q} index={i} grade={g} flagged={session.flags.includes(q.id)}>
              <AnswerInput q={q} value={answers[q.id]} readOnly />
              {showFeedback && <div className="outcome">
                {auto.status === 'manual' && <SelfCheck q={q} value={session.manual[q.id]} onSet={(v) => setManual(q.id, v)} />}
                {showAnswer && <div className="rightanswer">Correct answer: <Markdown text={right} /></div>}
                {q.answer?.explanation && <div className="generalfeedback"><Markdown text={q.answer.explanation} /></div>}
                {right == null && !q.answer?.explanation && <div className="muted">No solution was provided for this question.</div>}
              </div>}
            </QuestionCard>
          )
        })}
        <div className="center actions">
          <button className="btn btn-secondary" onClick={leave}>Finish review</button>
          <button className="btn btn-primary" onClick={retry}>Reattempt quiz</button>
        </div>
      </div>
    </main>
  )
}

function SelfCheck({ q, value, onSet }: { q: Question; value: number | undefined; onSet: (v: number) => void }) {
  const max = q.points
  return (
    <div className="selfcheck">
      <b>Mark your answer</b>
      {max != null ? (
        <>
          <button className={`btn btn-small ${value === max ? 'on' : ''}`} onClick={() => onSet(max)}>Correct</button>
          <button className={`btn btn-small ${value != null && value > 0 && value < max ? 'on' : ''}`} onClick={() => onSet(Math.round((max / 2) * 2) / 2)}>Partial credit</button>
          <button className={`btn btn-small ${value === 0 ? 'on' : ''}`} onClick={() => onSet(0)}>Incorrect</button>
          <label>Points <input type="number" min={0} max={max} step={0.5} value={value ?? ''} onChange={(e) => e.target.value !== '' && onSet(Math.min(max, Math.max(0, Number(e.target.value))))} /> / {fmt(max)}</label>
        </>
      ) : <span className="muted">This question is for practice only and doesn’t count towards your score.</span>}
    </div>
  )
}
