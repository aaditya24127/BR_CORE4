import { useState, useEffect, useEffectEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardCheck, Lightbulb, Sparkles } from 'lucide-react'
import { ask, cloud, remoteAI } from './api'
import { analystInput, usableQuestion } from './analyst'
import { checkPlan, guidanceFor } from './planning'
import { item, questions, type Project, type Item } from './model'
import { guidance } from './language'
import './plan-check.css'

export function PlanCheck({ p, review }: { p: Project; review?: (q: Item) => void }) {
  const { conflicts, essential, open, changes } = checkPlan(p)
  const remaining = questions(p).filter((i) => !i.skipped && i.priority !== 'Optional')
  const optional = questions(p).filter((i) => !i.skipped && i.priority === 'Optional')
  const issues = conflicts.length
  const first = remaining[0] || optional[0]
  const list = questions(p)
    .sort((a, b) => Number(a.skipped) - Number(b.skipped))
    .slice(0, 5)
  const link = (q: Item) =>
    review ? (
      <button key={q.id} className="link" onClick={() => review(q)}>
        {q.title}
        {q.skipped ? ' · Skipped' : ''}
      </button>
    ) : (
      <Link key={q.id} className="link" to="#discover" state={{ answerId: q.id }}>
        {q.title}
        {q.skipped ? ' · Skipped' : ''}
      </Link>
    )
  return (
    <section className="plan-check" aria-label="Brief check">
      <div className="check-heading">
        <ClipboardCheck size={18} />
        <b>Brief check</b>
        <small>
          {essential.length} essential · {open.length - essential.length} other open
        </small>
      </div>
      {!!issues && (
        <div className="plan-risks" role="alert">
          {conflicts.map((c, i) => (
            <p key={i}>
              {c.message}{' '}
              {c.stage === 'discovery' && review && p.items.some((a) => a.id === c.id) ? (
                <button className="link" onClick={() => review(p.items.find((a) => a.id === c.id)!)}>
                  Review choice
                </button>
              ) : (
                <Link
                  className="link"
                  to={c.stage === 'discovery' ? '#discover' : '#' + c.stage}
                  state={c.stage === 'discovery' ? { answerId: c.id } : undefined}
                >
                  Review {c.stage}
                </Link>
              )}
            </p>
          ))}
        </div>
      )}
      {!!list.length && <div className="check-list">{list.map(link)}</div>}
      {changes.length > 0 && <small>{changes.join(' ')}</small>}
      {!changes.length && !open.length && !issues && <p>All tracked decisions have been reviewed.</p>}
      {review && first && (
        <button className="link" onClick={() => review(first)}>
          {remaining.length ? 'Continue with follow-ups' : 'Review optional ideas'}{' '}
          <ArrowRight size={15} />
        </button>
      )}
      {!review && open.length > list.length && (
        <Link className="link" to="#discover">
          Review all open questions
        </Link>
      )}
      {!!open.length && <small>You can export this draft now. Unanswered items stay open.</small>}
    </section>
  )
}

export function RoundReview({
  p,
  demo,
  include,
}: {
  p: Project
  demo: boolean
  include: (q: Item) => void
}) {
  const tips = guidanceFor(p)
  const [attempt, retry] = useState(0)
  const [state, show] = useState<{ message: string; question?: Item }>({ message: '' })
  const enabled =
    p.mode !== 'Manual' &&
    !p.items.some((i) => i.id === 'sale-kind' && !i.answer) &&
    !p.items.filter((i) => i.status !== 'Confirmed').every((i) => i.skipped)
  const auto =
    enabled &&
    !cloud &&
    p.items.some((i) => i.answer) &&
    p.items.filter((i) => i.id.startsWith('model-')).length < 2
  const signature = JSON.stringify(analystInput(p, demo))
  const accept = useEffectEvent((a: Awaited<ReturnType<typeof ask>>) => usableQuestion(p, a))
  useEffect(() => {
    if (!enabled || (!auto && !attempt)) return
    const cancel = new AbortController()
    const timer = window.setTimeout(() => {
      show({ message: 'BR is checking your answers for one missed decision…' })
      void ask(JSON.parse(signature), cancel.signal)
        .then((a) => {
          if (cancel.signal.aborted) return
          if (!accept(a)) return show({ message: 'BR found no additional question to recommend.' })
          show({
            message: 'Suggested follow-up · ' + (a.provider || 'BR'),
            question: item(a.topic, {
              id: 'model-' + crypto.randomUUID(),
              source: 'BR',
              question: a.question,
              suggestion: a.suggestion,
              quote: a.quote,
              priority: 'Important',
              kind: 'Features',
            }),
          })
        })
        .catch(() => {
          if (!cancel.signal.aborted)
            show({ message: 'BR could not complete the model check. Guided questions are available.' })
        })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      cancel.abort()
    }
  }, [signature, auto, attempt, enabled])
  if (p.mode === 'Manual') return null
  return (
    <div className="plan-check round-review">
      <div className="check-heading">
        <Sparkles size={18} />
        <b>BR review</b>
        <small>{guidance(p)} guidance</small>
      </div>
      {enabled && (
        <div aria-live="polite" className="model-check">
          <small>{state.message}</small>
          {state.question && (
            <>
              <b>{state.question.question}</b>
              <button className="link" onClick={() => include(state.question!)}>
                Answer this question <ArrowRight size={15} />
              </button>
            </>
          )}
          {(!auto || state.message) && !state.message.includes('is checking') && (
            <button
              className="link"
              onClick={() => {
                if (
                  !cloud ||
                  window.confirm(
                    'Send this request and its decisions for a follow-up? This uses ' + remoteAI + '.',
                  )
                )
                  retry((n) => n + 1)
              }}
            >
              {state.message ? 'Check again' : 'Ask BR to check my answers'}
            </button>
          )}
        </div>
      )}
      <details>
        <summary>Suggested visitor journey and optional features</summary>
        <p>{tips.journey}</p>
        <p>{tips.exception}</p>
        {tips.ideas.length > 0 && (
          <>
            <small>These ideas stay outside scope until you choose them.</small>
            <div className="check-list">
              {tips.ideas.map((s) => (
                <button
                  key={s}
                  className="link"
                  onClick={() =>
                    include(
                      item(s, {
                        id: 'idea-' + s,
                        question: 'Should the first release include ' + s.toLowerCase() + '?',
                        source: 'BR',
                        kind: 'Features',
                        priority: 'Optional',
                        options: [s, 'No, leave this out'],
                        suggestion: s,
                      }),
                    )
                  }
                >
                  <Lightbulb size={15} />
                  {s}
                </button>
              ))}
            </div>
          </>
        )}
      </details>
    </div>
  )
}
