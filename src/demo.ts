import type { Exam } from './exam'

/** Small self-written demo; not taken from any course exam. */
export const DEMO_EXAM: Exam = {
  title: 'Sample quiz',
  durationMinutes: 5,
  source: 'Exam Trainer',
  questions: [
    {
      id: 'q1', number: '1', type: 'single', points: 1,
      prompt: 'Which data structure prevents duplicate elements?',
      options: [{ id: 'a', text: '`ArrayList`' }, { id: 'b', text: '`HashSet`' }, { id: 'c', text: '`LinkedList`' }],
      answer: { correct: ['b'], tolerance: null, explanation: 'A `Set` contains each element at most once.' },
    },
    {
      id: 'q2', number: '2', type: 'multiple', points: 2,
      prompt: 'Which statements about `try` and `finally` are true?',
      options: [
        { id: 'a', text: 'The `finally` block runs even if the `try` block contains a `return` statement.' },
        { id: 'b', text: 'A `try` block always needs a `catch` block.' },
        { id: 'c', text: 'The `finally` block runs even if an exception is thrown.' },
      ],
      answer: { correct: ['a', 'c'], tolerance: null, explanation: null },
    },
    {
      id: 'q3', number: '3', type: 'numeric', points: 1,
      prompt: 'How many distinct values can 8 bits represent?',
      options: null,
      answer: { correct: 256, tolerance: 0, explanation: '2^8 = 256' },
    },
    {
      id: 'q4', number: '4', type: 'short', points: 1,
      prompt: 'Which Git subcommand creates a new commit? Enter just the subcommand.',
      options: null,
      answer: { correct: ['commit', 'git commit'], tolerance: null, explanation: null },
    },
    {
      id: 'q5', number: '5', type: 'code', points: 2,
      prompt: 'Write a Java method `int max(int[] a)` that returns the largest element in the array.',
      options: null,
      answer: { correct: null, tolerance: null, explanation: '```java\nint max(int[] a) {\n  int m = a[0];\n  for (int x : a) if (x > m) m = x;\n  return m;\n}\n```' },
    },
  ],
}

// Only replace the original built-in quiz. Edited drafts and imported quizzes keep their wording.
export function restoreSample(exam: Exam): Exam {
  if (exam.title !== 'Demo: Übungstest' || exam.source !== 'Beispiel des Trainers') return exam
  const previous = {
    ...DEMO_EXAM,
    title: exam.title,
    source: exam.source,
    questions: DEMO_EXAM.questions.map((q, i) => ({
      ...q,
      prompt: [
        'Welche Datenstruktur erlaubt keine doppelten Elemente?',
        'Welche Aussagen über `try`/`finally` sind korrekt?',
        'Wie viele Werte lassen sich mit 8 Bit darstellen?',
        'Mit welchem Git-Befehl legt man einen neuen Commit an? (nur das Unterkommando)',
        'Schreiben Sie eine Java-Methode `int max(int[] a)`, die das größte Element zurückgibt.',
      ][i],
      options: i === 1 ? [
        { id: 'a', text: 'Der `finally`-Block läuft auch nach einem `return` im `try`.' },
        { id: 'b', text: 'Ein `try` braucht immer ein `catch`.' },
        { id: 'c', text: 'Der `finally`-Block läuft auch, wenn eine Exception geworfen wird.' },
      ] : q.options,
      answer: i === 0 ? { ...q.answer, explanation: 'Ein `Set` enthält jedes Element höchstens einmal.' } : q.answer,
    })),
  }
  return JSON.stringify(exam) === JSON.stringify(previous) ? DEMO_EXAM : exam
}
