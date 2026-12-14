export const CONVERTER_PROMPT = `Convert the attached exam PDF into JSON for an exam trainer. Output only valid JSON, no comments or Markdown fences, matching this schema:

{
  "title": string,
  "durationMinutes": number | null,
  "source": string | null,
  "questions": [{
    "id": string,
    "number": string,
    "type": "single" | "multiple" | "short" | "numeric" | "text" | "code",
    "prompt": string,
    "options": [{ "id": string, "text": string }] | null,
    "points": number | null,
    "answer": {
      "correct": string[] | string | number | null,
      "tolerance": number | null,
      "explanation": string | null
    } | null
  }]
}

Rules:
- Extract strictly what is in the document. Do not invent questions, options, points, durations or answers.
- Keep the original language and wording; preserve code, formulas and tables in Markdown inside "prompt".
- type: "single"/"multiple" only if the document lists options; otherwise "short" (exact word/phrase), "numeric" (a number), "text" (free explanation) or "code".
- For single/multiple, "correct" is the list of option ids. For short/numeric it is the expected value.
- One entry per sub-question (e.g. 2a, 2b) if they are graded separately.
- If the document contains correct answers or a model solution, put them in "answer"; otherwise set "answer": null.
- Use null for anything not stated. If a part is unreadable, keep it and add "[unclear]" to the prompt.`
