import { describe, expect, it } from 'vitest'
import { grade, parseExam, type Question } from './exam'

const q = (p: Partial<Question>): Question => ({ id: 'q', number: '1', type: 'single', prompt: 'x', options: null, points: 2, answer: null, ...p })
const opts = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }]

describe('parseExam', () => {
  it('rejects missing questions', () => {
    expect(parseExam({ title: 't' }).exam).toBeNull()
  })
  it('keeps missing facts empty instead of inventing them', () => {
    const { exam } = parseExam({ questions: [{ prompt: 'Erklären Sie X.' }] })
    expect(exam!.questions[0]).toMatchObject({ type: 'text', points: null, answer: null, options: null })
    expect(exam!.durationMinutes).toBeNull()
  })
  it('downgrades choice questions without options and reports it', () => {
    const { exam, errors } = parseExam({ questions: [{ prompt: 'x', type: 'single' }] })
    expect(exam!.questions[0].type).toBe('text')
    expect(errors.length).toBe(1)
  })
})

describe('grade', () => {
  it('grades single choice', () => {
    const s = q({ options: opts, answer: { correct: ['b'], tolerance: null, explanation: null } })
    expect(grade(s, 'b')).toEqual({ status: 'correct', score: 2, max: 2 })
    expect(grade(s, 'a').status).toBe('incorrect')
    expect(grade(s, undefined)).toEqual({ status: 'unanswered', score: 0, max: 2 })
  })
  it('gives partial credit for multiple choice and penalises wrong picks', () => {
    const m = q({ type: 'multiple', options: opts, answer: { correct: ['a', 'c'], tolerance: null, explanation: null } })
    expect(grade(m, ['a', 'c']).score).toBe(2)
    expect(grade(m, ['a'])).toEqual({ status: 'partial', score: 1, max: 2 })
    expect(grade(m, ['a', 'b']).score).toBe(0)
  })
  it('matches short answers loosely and numeric answers with tolerance', () => {
    expect(grade(q({ type: 'short', answer: { correct: ['git commit'], tolerance: null, explanation: null } }), '  Git   Commit ').status).toBe('correct')
    const n = q({ type: 'numeric', answer: { correct: 4096, tolerance: 0.5, explanation: null } })
    expect(grade(n, '4096,4').status).toBe('correct')
    expect(grade(n, '4097').status).toBe('incorrect')
  })
  it('leaves free text and keyless questions to self-check', () => {
    expect(grade(q({ type: 'code' }), 'int x;').status).toBe('manual')
    expect(grade(q({ options: opts }), 'a')).toEqual({ status: 'manual', score: null, max: 2 })
  })
})
