import { useRef, useState } from 'react'
import { DEMO_EXAM } from './demo'
import { parseExam, type Exam } from './exam'
import { CONVERTER_PROMPT } from './prompt'
import { Icon, StudyIllustration } from './visuals'

export type HelpTopic = 'help' | 'privacy' | 'pdf'

const steps = [
  {
    title: 'Set up your quiz',
    hint: 'Check the questions and choose a time limit.',
    detail: 'Open the sample and choose “Export JSON” for a template. You can edit questions before starting. Leave the time limit blank for untimed practice.',
  },
  {
    title: 'Answer questions',
    hint: 'Flag questions to revisit before submitting.',
    detail: 'Use the numbers to jump between questions. “Finish attempt” opens a summary where you can still change answers. Timed quizzes submit automatically when time runs out, even if you close the page and return later.',
  },
  {
    title: 'Review your results',
    hint: 'Compare your answers with the solutions.',
    detail: 'The trainer checks choice, short answer and numerical questions against the answer key. Mark written responses, code and answers without a key yourself. Ungraded questions don’t affect your score.',
  },
]

export function Help({ topic }: { topic: HelpTopic }) {
  const [copyStatus, setCopyStatus] = useState('')
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(CONVERTER_PROMPT)
      setCopyStatus('Copied')
    } catch { setCopyStatus('Select the text below and copy it manually.') }
  }

  return <>
    {steps.map(step => <details key={step.title}>
      <summary>{step.title}</summary>
      <p>{step.detail}</p>
    </details>)}
    <details open={topic === 'pdf'}>
      <summary>How do I use a PDF?</summary>
      <p>Copy the prompt below and send it with your PDF to an AI tool of your choice. Choose “Paste JSON” on the home page and paste the response. Check the questions and answers against the original before you start.</p>
      <p><b>Important</b> · The AI service receives any files you upload to it. Only use material you have permission to share and remove personal information first.</p>
      <button className="btn btn-primary" onClick={copyPrompt}>Copy prompt</button> <span role="status">{copyStatus}</span>
      <pre className="prompt" tabIndex={0}>{CONVERTER_PROMPT}</pre>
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
        <p>Turn your questions into a Moodle-style practice exam. No sign-in required.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => onLoad(DEMO_EXAM, [])}><Icon name="play" size={16}/>Try a sample quiz</button>
          <span>{DEMO_EXAM.questions.length} questions · {DEMO_EXAM.durationMinutes} min</span>
        </div>
      </div>
      <StudyIllustration />
    </section>

    <div className="home-columns">
      <section className="loader">
        <div className="row-between">
          <h2>Load a quiz</h2>
          <button className="btn btn-link" onClick={() => { setPaste(!paste); setErrors([]) }}>
            <Icon name={paste ? 'file' : 'code'} size={18}/>{paste ? 'Use a file' : 'Paste JSON'}
          </button>
        </div>
        {paste ? <div className="paste">
          <textarea autoFocus aria-label="JSON text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "title": "...", "questions": [...] }' />
          <button className="btn btn-primary" disabled={!text.trim()} onClick={() => accept(text)}>Load quiz<Icon name="next" size={17}/></button>
        </div> : <>
          <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = '' }}/>
          <button className={drag ? 'drop over' : 'drop'} onClick={() => picker.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files[0]) }}>
            <Icon name="upload" size={29}/>
            <span><strong>Choose a JSON file</strong> or drop it here</span>
          </button>
        </>}
        {errors.length > 0 && <div role="alert" className="alert alert-danger">{errors.join(' ')}</div>}
        <button className="btn btn-link" onClick={() => help('pdf')}>Only have a PDF?<Icon name="next" size={16}/></button>
      </section>

      <section className="steps">
        <h2>How it works</h2>
        <ol>
          {steps.map(step => <li key={step.title}>
            <details>
              <summary><b>{step.title}</b><span>{step.hint}</span><Icon name="chevron" size={18}/></summary>
              <p>{step.detail}</p>
            </details>
          </li>)}
        </ol>
      </section>
    </div>

    <button className="privacy" onClick={() => help('privacy')}>
      <Icon name="shield" size={22}/>
      <span>Your quiz and answers stay in this browser.</span>
      <Icon name="next" size={16}/>
    </button>
  </main>
}
