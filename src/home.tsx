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
      setCopyStatus('Kopiert')
    } catch { setCopyStatus('Bitte markiere und kopiere den Text unten.') }
  }

  return <>
    <p>Öffne den Beispieltest oder lade deine Fragen im JSON-Format. Vor dem Start kannst du die Fragen bearbeiten, das Zeitlimit ändern oder es ganz entfernen.</p>
    <details>
      <summary>Wie komme ich an eine JSON-Datei?</summary>
      <p>Öffne den Beispieltest und wähle „JSON exportieren“. Du kannst diese Vorlage bearbeiten oder hier direkt den passenden JSON-Text einfügen.</p>
    </details>
    <details open={topic === 'pdf'}>
      <summary>Wie kann ich eine PDF verwenden?</summary>
      <p>Kopiere die Anweisung und gib sie mit deiner PDF an ein KI-Tool deiner Wahl. Füge die Antwort über „JSON einfügen“ ein. Vergleiche Fragen und Lösungen vor dem Start mit dem Original.</p>
      <p><b>Wichtig</b> · Externe KI-Dienste erhalten die Inhalte, die du dort hochlädst. Verwende nur freigegebene Unterlagen ohne persönliche Daten.</p>
      <button className="btn btn-primary" onClick={copyPrompt}>Anweisung kopieren</button> <span role="status">{copyStatus}</span>
      <pre className="prompt" tabIndex={0}>{CONVERTER_PROMPT}</pre>
    </details>
    <details>
      <summary>Wie läuft ein Versuch ab?</summary>
      <p>Über die Nummern springst du zwischen Fragen. Markiere Unsicheres mit der Fahne. Unter „Versuch beenden“ kannst du offene Fragen prüfen und zum Test zurückkehren. Erst „Abgeben“ schließt den Versuch nach Bestätigung ab. Bei Zeitablauf geschieht das automatisch, auch wenn du die Seite später wieder öffnest.</p>
      <p>Aufgaben mit Lösungsschlüssel wertet der Trainer automatisch aus. Freitext, Code und Aufgaben ohne Schlüssel prüfst du selbst. Fragen ohne Punktzahl zählen nicht zum Ergebnis.</p>
    </details>
    <details open={topic === 'privacy'}>
      <summary>Wer sieht meine Daten?</summary>
      <p>Der Trainer verarbeitet deine Datei und Antworten in diesem Browser. Er übermittelt sie weder an Moodle noch an einen Server. Es gibt keine Anmeldung und keine Synchronisierung.</p>
      <p>Wer dasselbe Browserprofil nutzt, kann gespeicherte Daten sehen. Wenn du nach der Auswertung zur Startseite gehst, wird der aktuelle Test mit deinen Antworten entfernt. Bis zu 100 Ergebnisse bleiben unter „Verlauf“, bis du sie dort oder über die Browserdaten löschst.</p>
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
      setErrors(['Der Inhalt ist kein gültiges JSON. Prüfe, ob du den vollständigen Test ohne zusätzlichen Text eingefügt hast.'])
      return
    }
    const { exam, errors } = parseExam(data)
    if (!exam) { setErrors(errors); return }
    onLoad(exam, errors)
  }
  async function readFile(file?: File) {
    if (!file) return
    if (/\.pdf$/i.test(file.name)) {
      setErrors(['Wandle deine PDF zuerst in JSON um. Die Anleitung findest du unter „Hilfe“.'])
      return
    }
    try { accept(await file.text()) } catch { setErrors(['Die Datei konnte nicht gelesen werden. Bitte wähle sie erneut aus.']) }
  }

  return <main tabIndex={-1} className="page home">
    <section className="hero">
      <div>
        <h1>Üben wie in <span>Moodle<svg viewBox="0 0 200 13" aria-hidden="true"><path d="M3 10Q91 -5 196 8Q104 5 3 13Z" fill="#1eab98"/></svg></span>.</h1>
        <p>Bereite dich mit eigenen Fragen auf deine Prüfung vor. Übe mit oder ohne Zeitlimit und sieh nach der Abgabe, wo du noch unsicher bist.</p>
        <div className="actions">
          <button className="btn btn-primary" onClick={() => onLoad(DEMO_EXAM, [])}><Icon name="play" size={16}/>Beispieltest öffnen</button>
          <span>{DEMO_EXAM.questions.length} Fragen · {DEMO_EXAM.durationMinutes} Min.</span>
        </div>
      </div>
      <StudyIllustration />
    </section>

    <div className="home-columns">
      <section className="loader">
        <h2>Eigenen Test laden</h2>
        <div className="modes">
          <button aria-pressed={!paste} onClick={() => { setPaste(false); setErrors([]) }}><Icon name="file" size={17}/>Datei</button>
          <button aria-pressed={paste} onClick={() => { setPaste(true); setErrors([]) }}><Icon name="code" size={18}/>JSON einfügen</button>
        </div>
        {paste ? <div className="paste">
          <textarea aria-label="JSON-Text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "title": "...", "questions": [...] }' />
          <button className="btn btn-primary" disabled={!text.trim()} onClick={() => accept(text)}>Test laden<Icon name="next" size={17}/></button>
        </div> : <>
          <input ref={picker} type="file" accept=".json,application/json" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = '' }}/>
          <button className={drag ? 'drop over' : 'drop'} onClick={() => picker.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files[0]) }}>
            <Icon name="upload" size={29}/>
            <span>JSON-Datei hierher ziehen oder</span>
            <strong>Datei auswählen</strong>
          </button>
        </>}
        {errors.length > 0 && <div role="alert" className="alert alert-danger">{errors.join(' ')}</div>}
        <button className="btn btn-link" onClick={() => help('pdf')}>Du hast nur eine PDF?<Icon name="next" size={16}/></button>
      </section>

      <section className="steps">
        <h2>So funktioniert’s</h2>
        <ol>
          <li><b>Test vorbereiten</b><p>Öffne ein Beispiel oder lade deine Fragen. Prüfe die Aufgaben und stelle das Zeitlimit ein.</p></li>
          <li><b>Fragen beantworten</b><p>Wechsle frei zwischen Fragen und markiere Aufgaben, die du später noch prüfen möchtest.</p></li>
          <li><b>Ergebnis ansehen</b><p>Vergleiche deine Antworten mit den Lösungen und bewerte offene Aufgaben selbst.</p></li>
        </ol>
      </section>
    </div>

    <section className="privacy">
      <Icon name="shield" size={28}/>
      <div><b>Deine Daten bleiben im Browser.</b> Keine Anmeldung, kein Upload. Test und Antworten werden lokal verarbeitet.</div>
      <button className="btn btn-link" onClick={() => help('privacy')}>Mehr erfahren<Icon name="next" size={16}/></button>
    </section>
  </main>
}
