# Prüfungstrainer

Standalone, Moodle-style exam trainer. No login, no backend: everything runs in the browser.

```bash
npm ci
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

## How it works

1. **Load** one JSON file (drag & drop, file picker or paste), with or without answers. The start page shows the schema and an LLM prompt for converting any exam PDF into this JSON (`src/prompt.ts`).
2. **Check before start:** edit question text, type, options, points, correct answers and the time limit; export the edited JSON.
3. **Attempt:** one question per page, question navigation with flags, countdown timer, autosave. No hints. Submission is automatic when time runs out.
4. **Review:** single/multiple choice, short and numeric answers are graded automatically (multiple choice with partial credit). Free text, code and questions without a key are self-checked.

Missing points, answers or durations stay empty; the trainer never fills them in. The current session and attempt history live in `localStorage`.

## JSON schema

```json
{
  "title": "string",
  "durationMinutes": 30,
  "source": "string or null",
  "questions": [{
    "id": "q1",
    "number": "1",
    "type": "single | multiple | short | numeric | text | code",
    "prompt": "Markdown text",
    "options": [{ "id": "a", "text": "..." }],
    "points": 1,
    "answer": { "correct": ["a"], "tolerance": null, "explanation": null }
  }]
}
```

`options` only for `single`/`multiple`; otherwise `null`. `answer` is `null` when the source has no solution.

## Data

Exam JSON files are course material and stay with the course folders in the `semester_3` workspace (for example `prog_2/04-list-set/test-4-collection-framework.json`). This repository holds only the app and its self-written demo.
