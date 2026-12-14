import { useRef, useState } from 'react'
import { DEMO_EXAM } from './demo'
import { parseExam, type Exam } from './exam'
import { CONVERTER_PROMPT } from './prompt'
import { Icon, StudyIllustration } from './visuals'

export type HelpTopic = 'help' | 'privacy' | 'pdf'

export function Help({ topic }: { topic: HelpTopic }) {
  const [copyStatus, setCopyStatus] = useState('')
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(CONVERTER_PROMPT)
      setCopyStatus('Copied')
    } catch { setCopyStatus('Select the text below and copy it manually.') }
  }

  return <>
    <p>Try the sample quiz or load your own questions from a JSON file. Before you start, you can edit the questions and change or remove the time limit.</p>
    <details>
      <summary>Where can I get a JSON file?</summary>
      <p>Open the sample quiz and select “Export JSON” to get a template you can edit. If you already have the text, choose “Paste JSON” on the home page.</p>
    </details>
    <details open={topic === 'pdf'}>
      <summary>How do I use a PDF?</summary>
      <p>Copy the prompt below and send it with your PDF to an AI tool of your choice. Choose “Paste JSON” on the home page and paste the response. Check the questions and answers against the original before you start.</p>
      <p><b>Important</b> · The AI service receives any files you upload to it. Only use material you have permission to share and remove personal information first.</p>
      <button className="btn btn-primary" onClick={copyPrompt}>Copy prompt</button> <span role="status">{copyStatus}</span>
      <pre className="prompt" tabIndex={0}>{CONVERTER_PROMPT}</pre>
    </details>
    <details>
      <summary>How does a quiz work?</summary>
      <p>Use the question numbers to jump between questions. Flag any you want to revisit. Select “Finish attempt” to check for unanswered questions. You can still return to the quiz until you confirm submission. Timed quizzes submit automatically when time runs out. Closing the page won’t pause the timer.</p>
      <p>Exam Trainer marks multiple choice, short answer and numerical questions automatically when an answer key is available. You mark written responses, code and questions without a key yourself. Questions without points don’t count towards your score.</p>
    </details>
    <details open={topic === 'privacy'}>
      <summary>Who can see my data?</summary>
      <p>Exam Trainer processes your file and answers in this browser. It never sends them to Moodle or a server. You don’t need an account, and your results don’t sync across devices.</p>
      <p>Anyone using this browser profile can see saved data. Returning home after reviewing your results removes the current quiz and your answers. History keeps your last 100 results until you clear your history or delete your browser data.</p>
    </details>
  </>
}

export function LoadView({ onLoad, help }: { onLoad: (e: Exam, w: string[]) => void; help: (topic: HelpTopic) => void }) {
  const [text, setText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [drag, setDrag] = useState(false)
  const [paste, setPaste] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  function accept(raw: string) {
    let data: unknown
    try { data = JSON.parse(raw.trim()) } catch {
      setErrors(['Invalid JSON. Check that you included the entire quiz without any extra text.'])
      return
    }
    const { exam, errors } = parseExam(data)
    if (!exam) { setErrors(errors); return }
    onLoad(exam, errors)
  }
  async function readFile(file?: File) {
    if (!file) return
    if (/\.pdf$/i.test(file.name)) {
      setErrors(['Convert your PDF to JSON first. Open Help for instructions.'])
      return
    }
    try { accept(await file.text()) } catch { setErrors(['Couldn’t read this file. Please select it again.']) }
  }

  return <main tabIndex={-1} className="page home">
    <section className="hero">
      <div>
        <h1>Ready for <span>Moodle<svg viewBox="0 0 200 13" aria-hidden="true"><path d="M3 10Q91 -5 196 8Q104 5 3 13Z" fill="#1eab98"/></svg></span>?</h1>
        <p>Turn your own questions into a practice exam. Try it with or without a timer, then review your answers to see what to work on next.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => onLoad(DEMO_EXAM, [])}><Icon name="play" size={16}/>Try a sample quiz</button>
          <span>{DEMO_EXAM.questions.length} questions · {DEMO_EXAM.durationMinutes} min</span>
        </div>
      </div>
      <StudyIllustration />
    </section>

    <div className="home-columns">
      <section className="loader">
        <h2>Load your own quiz</h2>
        <div className="modes">
          <button aria-pressed={!paste} onClick={() => { setPaste(false); setErrors([]) }}><Icon name="file" size={17}/>File</button>
          <button aria-pressed={paste} onClick={() => { setPaste(true); setErrors([]) }}><Icon name="code" size={18}/>Paste JSON</button>
        </div>
        {paste ? <div className="paste">
          <textarea aria-label="JSON text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "title": "...", "questions": [...] }' />
          <button className="btn btn-primary" disabled={!text.trim()} onClick={() => accept(text)}>Load quiz<Icon name="next" size={17}/></button>
        </div> : <>
          <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = '' }}/>
          <button className={drag ? 'drop over' : 'drop'} onClick={() => picker.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files[0]) }}>
            <Icon name="upload" size={29}/>
            <span>Drop a JSON file here or</span>
            <strong>Choose file</strong>
          </button>
        </>}
        {errors.length > 0 && <div role="alert" className="alert alert-danger">{errors.join(' ')}</div>}
        <button className="btn btn-link" onClick={() => help('pdf')}>Only have a PDF?<Icon name="next" size={16}/></button>
      </section>

      <section className="steps">
        <h2>How it works</h2>
        <ol>
          <li><b>Set up your quiz</b><p>Try the sample or load your own questions. Check the quiz and set a time limit if you want one.</p></li>
          <li><b>Answer the questions</b><p>Move between questions in any order and flag the ones you want to revisit.</p></li>
          <li><b>Review your results</b><p>Compare your answers with the solutions and mark your own written responses.</p></li>
        </ol>
      </section>
    </div>

    <section className="privacy">
      <Icon name="shield" size={28}/>
      <div><b>Your data stays in your browser.</b> No sign-in or uploads. Your quiz and answers are processed locally.</div>
      <button className="btn btn-link" onClick={() => help('privacy')}>Learn more<Icon name="next" size={16}/></button>
    </section>
  </main>
}
