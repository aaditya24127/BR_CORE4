import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { designQuestions } from './design-intent'
import type { Project } from './model'
import { Modal, Button } from './ui'
import { BriefChoice, MotionSample } from './deck'
import './design-check.css'

type Props = {
  p: Project
  save: (p: Project) => void
  auto?: boolean
  advance?: () => void
  openBrief?: () => void
}
export function DesignCheck({ p, save, auto, openBrief }: Props) {
  const [open, show] = useState(!!auto && !p.designQA?.confirmed)
  const location = useLocation(),
    navigate = useNavigate()
  function dismiss() {
    show(false)
    if (auto && location.state?.confirmDesign)
      navigate(location.pathname + location.search + location.hash, {
        replace: true,
        state: { ...location.state, confirmDesign: false },
      })
  }
  if (!p.design || p.skipDesign) return null
  return (
    <>
      {!auto && (
        <Button variant="outline" onClick={() => show(true)}>
          {p.designQA?.confirmed ? 'Review design answers' : 'Confirm design details'}
        </Button>
      )}
      {open && <Questions p={p} save={save} close={dismiss} openBrief={openBrief} />}
    </>
  )
}

export function Questions({ p, save, close, advance, openBrief }: Props & { close: () => void }) {
  const qs = designQuestions(p.design!)
  const [answers, set] = useState<Record<string, string>>(p.designQA?.answers || {})
  const [custom, other] = useState<Record<string, boolean>>({})
  const count = qs.filter((q) => answers[q.key]?.trim()).length
  function finish(confirm: boolean, next = advance) {
    save({
      ...p,
      designQA: {
        confirmed: confirm,
        answers: Object.fromEntries(qs.map(({ key }) => [key, answers[key]?.trim() || ''])),
      },
    })
    close()
    next?.()
  }
  return (
    <Modal title="Confirm your design" close={close} wide>
      <div className="design-check">
        <div className="row between">
          <strong>
            {p.design!.theme.theme} · {p.design!.pages.length} pages
          </strong>
          <span>
            {count} of {qs.length} answered
          </span>
        </div>
        <p>These answers guide the developer. Your preview stays as you designed it.</p>
        {qs.map(({ key, title, options }, i) => {
          const isCustom = custom[key] ?? (!!answers[key] && !options.includes(answers[key]))
          return (
            <fieldset key={key}>
              <legend>
                {i + 1}. {title}
              </legend>
              {[...options, 'Other'].map((choice) => (
                <button
                  key={choice}
                  aria-pressed={choice === 'Other' ? isCustom : answers[key] === choice && !isCustom}
                  onClick={() => {
                    other({ ...custom, [key]: choice === 'Other' })
                    set({ ...answers, [key]: choice === 'Other' ? '' : choice })
                  }}
                >
                  {choice !== 'Other' && (key === 'motion' || key === 'models') && (
                    <MotionSample
                      type={
                        key === 'motion'
                          ? ['still', 'fade', 'slide'][options.indexOf(choice)]
                          : ['photo', 'cube', 'mix'][options.indexOf(choice)]
                      }
                    />
                  )}
                  {choice}
                </button>
              ))}
              {isCustom && (
                <input
                  aria-label={title}
                  value={answers[key] || ''}
                  maxLength={500}
                  onChange={(e) => set({ ...answers, [key]: e.target.value })}
                  placeholder="Describe what you want"
                />
              )}
            </fieldset>
          )
        })}
      </div>
      <div className="row between" style={{ flexWrap: 'wrap' }}>
        <Button
          variant="outline"
          onClick={() =>
            p.designQA?.confirmed ? close() : count || p.designQA || advance ? finish(false) : close()
          }
        >
          {p.designQA?.confirmed ? 'Cancel' : 'Review later'}
        </Button>
        {openBrief && (
          <BriefChoice
            p={p}
            stage="confirmation"
            open={() => {
              const unchanged = qs.every(({ key }) => answers[key] === p.designQA?.answers[key])
              finish(!!p.designQA?.confirmed && unchanged, openBrief)
            }}
          />
        )}
        <Button disabled={count !== qs.length} onClick={() => finish(true)}>
          {advance ? 'Confirm & continue to Technical' : 'Confirm answers'}
        </Button>
      </div>
    </Modal>
  )
}
