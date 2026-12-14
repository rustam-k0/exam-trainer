export type QuestionType = 'single' | 'multiple' | 'short' | 'numeric' | 'text' | 'code'
export const QUESTION_TYPES: QuestionType[] = ['single', 'multiple', 'short', 'numeric', 'text', 'code']

export interface Option { id: string; text: string }
export interface Answer {
  correct: string[] | string | number | null
  tolerance: number | null
  explanation: string | null
}
export interface Question {
  id: string
  number: string
  type: QuestionType
  prompt: string
  options: Option[] | null
  points: number | null
  answer: Answer | null
}
export interface Exam {
  title: string
  durationMinutes: number | null
  source: string | null
  questions: Question[]
}

export type Response = string | string[] | undefined
export type Status = 'correct' | 'partial' | 'incorrect' | 'unanswered' | 'manual'
export interface Grade { status: Status; score: number | null; max: number | null }

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v.replace(',', '.')))) return Number(v.replace(',', '.'))
  return null
}

/** Validate and normalize untrusted JSON. Never fills in missing facts. */
export function parseExam(raw: unknown): { exam: Exam | null; errors: string[] } {
  const errors: string[] = []
  if (!raw || typeof raw !== 'object') return { exam: null, errors: ['The JSON must be an object.'] }
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.questions) || r.questions.length === 0) return { exam: null, errors: ['The "questions" array is missing or empty.'] }
  const seen = new Set<string>()
  const questions: Question[] = r.questions.map((item, i) => {
    const q = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const label = `Question ${i + 1}`
    let id = str(q.id).trim() || `q${i + 1}`
    if (seen.has(id)) { errors.push(`${label}: duplicate ID "${id}".`); id = `${id}-${i + 1}` }
    seen.add(id)
    const rawOptions = Array.isArray(q.options) ? q.options : null
    const options = rawOptions && rawOptions.length
      ? rawOptions.map((o, j) => {
        const opt = (o && typeof o === 'object' ? o : { text: o }) as Record<string, unknown>
        return { id: str(opt.id).trim() || String.fromCharCode(97 + j), text: str(opt.text) }
      })
      : null
    let type = str(q.type) as QuestionType
    if (!QUESTION_TYPES.includes(type)) {
      if (type) errors.push(`${label}: unknown type "${type}". Imported as "${options ? 'single' : 'text'}".`)
      type = options ? 'single' : 'text'
    }
    if ((type === 'single' || type === 'multiple') && !options) {
      errors.push(`${label}: type "${type}" requires options. Imported as "text".`)
      type = 'text'
    }
    if (!str(q.prompt).trim()) errors.push(`${label}: question text is missing.`)
    const a = q.answer && typeof q.answer === 'object' ? (q.answer as Record<string, unknown>) : null
    let correct: Answer['correct'] = null
    if (a) {
      const c = a.correct
      if (Array.isArray(c)) correct = c.map(str)
      else if (typeof c === 'number') correct = c
      else if (typeof c === 'string') correct = c
    }
    return {
      id,
      number: str(q.number).trim() || String(i + 1),
      type,
      prompt: str(q.prompt),
      options,
      points: num(q.points),
      answer: a ? { correct, tolerance: num(a.tolerance), explanation: a.explanation == null ? null : str(a.explanation) } : null,
    }
  })
  return {
    exam: { title: str(r.title).trim() || 'Untitled quiz', durationMinutes: num(r.durationMinutes), source: r.source == null ? null : str(r.source), questions },
    errors,
  }
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const list = (c: Answer['correct']) => (c == null ? [] : Array.isArray(c) ? c : [String(c)])
export const hasKey = (q: Question) => q.answer != null && list(q.answer.correct).length > 0

export function isAnswered(r: Response) {
  return Array.isArray(r) ? r.length > 0 : !!r && r.trim() !== ''
}

/** Auto-grade a response. text/code and questions without a key need self-check. */
export function grade(q: Question, r: Response): Grade {
  const max = q.points
  const scaled = (fraction: number): Grade => ({
    status: fraction >= 1 ? 'correct' : fraction <= 0 ? 'incorrect' : 'partial',
    score: max == null ? null : Math.round(max * fraction * 100) / 100,
    max,
  })
  if (q.type === 'text' || q.type === 'code' || !hasKey(q)) return { status: isAnswered(r) ? 'manual' : 'unanswered', score: isAnswered(r) ? null : max == null ? null : 0, max }
  if (!isAnswered(r)) return { status: 'unanswered', score: max == null ? null : 0, max }
  const key = list(q.answer!.correct)
  switch (q.type) {
    case 'single':
      return scaled(key.includes(String(r)) ? 1 : 0)
    case 'multiple': {
      const chosen = Array.isArray(r) ? r : [String(r)]
      const hits = chosen.filter((c) => key.includes(c)).length
      const wrong = chosen.length - hits
      return scaled(Math.max(0, (hits - wrong) / key.length))
    }
    case 'short':
      return scaled(key.some((k) => norm(k) === norm(String(r))) ? 1 : 0)
    case 'numeric': {
      const value = num(String(r))
      const tol = q.answer!.tolerance ?? 0
      return scaled(value != null && key.some((k) => { const n = num(k); return n != null && Math.abs(n - value) <= tol + 1e-9 }) ? 1 : 0)
    }
  }
}

export function correctText(q: Question): string | null {
  if (!hasKey(q)) return null
  const key = list(q.answer!.correct)
  if (q.options && (q.type === 'single' || q.type === 'multiple')) {
    return key.map((k) => q.options!.find((o) => o.id === k)?.text ?? k).join('\n')
  }
  const tol = q.answer!.tolerance
  return key.join(' | ') + (q.type === 'numeric' && tol ? ` (± ${tol})` : '')
}

export function exportExam(exam: Exam) {
  return JSON.stringify(exam, null, 2)
}
