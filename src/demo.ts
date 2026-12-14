import type { Exam } from './exam'

/** Small self-written demo; not taken from any course exam. */
export const DEMO_EXAM: Exam = {
  title: 'Demo: Übungstest',
  durationMinutes: 5,
  source: 'Beispiel des Trainers',
  questions: [
    {
      id: 'q1', number: '1', type: 'single', points: 1,
      prompt: 'Welche Datenstruktur erlaubt keine doppelten Elemente?',
      options: [{ id: 'a', text: '`ArrayList`' }, { id: 'b', text: '`HashSet`' }, { id: 'c', text: '`LinkedList`' }],
      answer: { correct: ['b'], tolerance: null, explanation: 'Ein `Set` enthält jedes Element höchstens einmal.' },
    },
    {
      id: 'q2', number: '2', type: 'multiple', points: 2,
      prompt: 'Welche Aussagen über `try`/`finally` sind korrekt?',
      options: [
        { id: 'a', text: 'Der `finally`-Block läuft auch nach einem `return` im `try`.' },
        { id: 'b', text: 'Ein `try` braucht immer ein `catch`.' },
        { id: 'c', text: 'Der `finally`-Block läuft auch, wenn eine Exception geworfen wird.' },
      ],
      answer: { correct: ['a', 'c'], tolerance: null, explanation: null },
    },
    {
      id: 'q3', number: '3', type: 'numeric', points: 1,
      prompt: 'Wie viele Werte lassen sich mit 8 Bit darstellen?',
      options: null,
      answer: { correct: 256, tolerance: 0, explanation: '2^8 = 256' },
    },
    {
      id: 'q4', number: '4', type: 'short', points: 1,
      prompt: 'Mit welchem Git-Befehl legt man einen neuen Commit an? (nur das Unterkommando)',
      options: null,
      answer: { correct: ['commit', 'git commit'], tolerance: null, explanation: null },
    },
    {
      id: 'q5', number: '5', type: 'code', points: 2,
      prompt: 'Schreiben Sie eine Java-Methode `int max(int[] a)`, die das größte Element zurückgibt.',
      options: null,
      answer: { correct: null, tolerance: null, explanation: '```java\nint max(int[] a) {\n  int m = a[0];\n  for (int x : a) if (x > m) m = x;\n  return m;\n}\n```' },
    },
  ],
}
