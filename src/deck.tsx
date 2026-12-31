import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, FileText, Palette, MessagesSquare, CodeXml } from 'lucide-react'
import { Modal, Button } from './ui'
import { questions, type Project } from './model'
import './journey.css'

export function Deck({
  title,
  previous,
  next,
  back,
  index,
  total,
  children,
  identity,
}: {
  title: string
  previous: string
  next: string
  back: () => void
  index: number
  total: number
  children: ReactNode
  identity: string
}) {
  const focus = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    focus.current?.focus({ preventScroll: true })
  }, [identity])
  return (
    <div className="br-deck">
      <button className="br-wing br-left" aria-label={'Back to ' + previous} onClick={back}>
        <span>
          <ArrowLeft /> Previous
        </span>
        <strong>{previous}</strong>
        <i />
        <i />
        <i />
      </button>
      <div className="br-wing br-right" aria-hidden="true">
        <span>
          Up next <ArrowRight />
        </span>
        <strong>{next}</strong>
        <i />
        <i />
        <i />
      </div>
      <div
        className="br-sheet br-current"
        key={identity}
        ref={focus}
        role="group"
        aria-label={title}
        tabIndex={-1}
      >
        <div className="br-count">
          <button onClick={back} aria-label="Previous card">
            <ArrowLeft />
          </button>
          <b>{title}</b>
          <span aria-live="polite">
            {index} of {total}
          </span>
        </div>
        <div className="br-ticks" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <i key={i} className={i < index ? 'filled' : ''} />
          ))}
        </div>
        {children}
      </div>
    </div>
  )
}

export function BriefChoice({ p, open, stage }: { p: Project; open: () => void; stage: string }) {
  const [asking, set] = useState(false)
  const left = questions(p).length
  return (
    <>
      <Button onClick={() => set(true)}>
        <FileText />
        Get brief
      </Button>
      {asking && (
        <Modal title="Get your brief now?" close={() => set(false)}>
          <div className="br-decision">
            <p>
              {left
                ? left + ' discovery ' + (left === 1 ? 'question is' : 'questions are') + ' still open. '
                : ''}
              Your draft includes the choices you’ve made. Unresolved details stay marked “To be
              confirmed”.
            </p>
            <Button
              onClick={() => {
                set(false)
                open()
              }}
            >
              <Check />
              Get brief now
            </Button>
            {left > 0 && (
              <Link
                to="#questions"
                state={{ reviewSkipped: true }}
                onClick={(event) => {
                  if (stage === 'questions') event.preventDefault()
                  set(false)
                }}
              >
                <MessagesSquare />
                Answer more questions
                <ArrowRight />
              </Link>
            )}
            {stage !== 'design' && stage !== 'confirmation' && (
              <Link to="#design" onClick={() => set(false)}>
                <Palette />
                {p.design ? 'Continue designing' : 'Design your website'}
                <ArrowRight />
              </Link>
            )}
            {stage !== 'technical' && stage !== 'basics' && stage !== 'confirmation' && (
              <Link to="#technical" state={{ confirmDesign: true }} onClick={() => set(false)}>
                <CodeXml />
                Review technical choices
                <ArrowRight />
              </Link>
            )}
            <button className="link" onClick={() => set(false)}>
              Keep working here
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
export function MotionSample({ type }: { type: string }) {
  if (type === 'cube')
    return (
      <span className="br-example" aria-hidden="true">
        <span className="br-box">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <i key={i} />
          ))}
        </span>
      </span>
    )
  return (
    <span className={'br-example ' + type} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}
