import { useState } from 'react'
import type { Row } from './client'
import { canSend, refresh, run, send, state } from './store'
import './dialogueChoices.css'

type Question = { title: string; options?: string[] | null }

export function DialogueChoices({ prompt }: { prompt: Row }) {
  const questions: Question[] = prompt.questions
  const [answers, setAnswers] = useState(() => questions.map(() => ''))
  const ready = canSend() && answers.every(answer => answer.trim())
  const choose = (index: number, value: string) =>
    setAnswers(previous => previous.map((answer, i) => i === index ? value : answer))
  return (
    <form className="dialogueChoices" aria-label="Reply to Codex" onSubmit={event => {
      event.preventDefault()
      if (!ready) return
      const text = questions.length === 1 ? answers[0] :
        questions.map((q, i) => q.title + '\n' + answers[i].trim()).join('\n\n')
      run(send(text, prompt))
    }}>
      <div className="choiceList">
        {questions.map((q, i) => (
          <fieldset key={i} disabled={state.loading}>
            <legend>{q.title}</legend>
            <div>
              {q.options?.map((option, j) => (
                <button type="button" key={j} aria-pressed={answers[i] === option}
                  onClick={() => choose(i, option)}>{option}</button>
              ))}
            </div>
            <input aria-label={q.title} placeholder={q.options?.length ? 'Or type your own answer' : 'Your answer'}
              value={answers[i]} onFocus={e => e.target.select()} onChange={e => choose(i, e.target.value)} />
          </fieldset>
        ))}
      </div>
      <div className="choiceActions">
        <button type="button" disabled={state.loading} onClick={() => {
          if (state.choicePrompt === prompt) state.choicePrompt = null
          refresh()
        }}>Dismiss</button>
        <button className="primary" disabled={!ready}>Submit</button>
      </div>
    </form>
  )
}
