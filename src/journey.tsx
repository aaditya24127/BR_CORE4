import { lazy, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  CircleDashed,
  CodeXml,
  FileText,
  Layers,
  ListChecks,
  MessagesSquare,
  Palette,
  Pencil,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { Brand, Button, CopyAction } from './ui'
import { questions, clientQuestionLimit, questionList, groups, type Item, type Project } from './model'
import { stageItems } from './planning'
import { Deck, BriefChoice, MotionSample } from './deck'
import { RoundReview } from './plan-check'
import { useAnalysis } from './api'
import { uiPrompts } from './design-intent'
const Technical = lazy(() => import('./editor/technical'))

type Actions = { p: Project; save: (p: Project) => void; demo: boolean }
export type QuestionCard = (fields: ReactNode, proposed: Project) => ReactNode
type Props = Actions & {
  open: () => void
  edit: (q: Item) => void
  render: (q: Item, next: (updated: Project, id: string) => void, card: QuestionCard) => ReactNode
  pending: boolean
}
const steps = [
  ['overview', 'Request'],
  ['questions', 'Questions'],
  ['design', 'Design'],
  ['technical', 'Technical'],
]
const symbols = [CheckCircle2, CircleHelp, CircleDashed]

function Overview({ p, edit }: { p: Project; edit: (q: Item) => void }) {
  const answers = stageItems(p)
  const open = questions(p)
  const review = useAnalysis((s) => s.reviews[p.id])
  return (
    <section className="br-sheet br-overview">
      <div className="br-intro">
        <span className="br-badge">
          <MessagesSquare />
        </span>
        <div>
          <small>Step 1 of 4</small>
          <h1>Your request</h1>
        </div>
      </div>
      <blockquote>{p.request}</blockquote>
      {p.notes.map((n, i) => (
        <blockquote key={i}>{n}</blockquote>
      ))}
      <div className="br-over-title">
        <Sparkles />
        <h2>What we understand</h2>
      </div>
      <p>
        Check the details below. You can correct them with the pencil or clarify them in the next step.
      </p>
      <div className="br-groups">
        {groups.map((status, i) => {
          const Icon = symbols[i],
            rows = answers.filter((q) => q.status === status && q.approval !== 'Rejected')
          if (!rows.length) return null
          return (
            <section key={status} className={'br-group g' + i}>
              <h3>
                <Icon />
                {status}
                <span>{rows.length}</span>
              </h3>
              {rows.map((q) => (
                <div className="br-fact" key={q.id}>
                  <div>
                    <b>{q.title}</b>
                    {q.skipped && <small> · Skipped</small>}
                    <p>
                      {i === 0
                        ? q.quote === (q.answer || q.detail)
                          ? '“' + q.quote + '”'
                          : q.answer || q.detail
                        : q.question || q.detail}
                    </p>
                    {q.quote && !(i === 0 ? q.answer || q.detail : q.question).includes(q.quote) && (
                      <small>“{q.quote}”</small>
                    )}
                  </div>
                  {p.items.some((r) => r.id === q.id && r.status === q.status) && (
                    <button className="icon" aria-label={'Edit ' + q.title} onClick={() => edit(q)}>
                      <Pencil />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )
        })}
      </div>
      {review && p.mode !== 'Manual' && (
        <small className="br-review-note" role="status">
          <Sparkles />
          {review}
        </small>
      )}
      <footer>
        {open.length > 0 && <CopyAction label="Copy questions" value={questionList(p)} />}
        <Button asChild>
          <Link to={open.length ? '#questions' : '#choose'}>
            {open.length ? 'Move to questions' : 'Continue to design'}
            <ArrowRight />
          </Link>
        </Button>
      </footer>
    </section>
  )
}

function Interview({
  p,
  render,
  startId,
  reviewSkipped,
}: {
  p: Project
  render: Props['render']
  startId?: string
  reviewSkipped?: boolean
}) {
  const go = useNavigate()
  const [trail, setTrail] = useState<string[]>([])
  const [future, setFuture] = useState<string[]>([])
  const [initial] = useState(() =>
    questions(p)
      .filter((i) => !i.skipped || reviewSkipped || i.id === startId)
      .map((i) => i.id),
  )
  const [id, pick] = useState(startId || initial[0])
  const current = p.items.find((q) => q.id === id)
  const prev = p.items.find((i) => i.id === trail.at(-1))
  function back() {
    if (!prev) return go('#overview')
    setFuture([id, ...future])
    setTrail(trail.slice(0, -1))
    pick(prev.id)
  }
  // The blue preview and the Continue button follow the same adaptive branch.
  function routeAfter(updated: Project, done: string) {
    const history = [...trail, done].filter((k) => updated.items.some((i) => i.id === k))
    const ahead = future.filter((k) => updated.items.some((i) => i.id === k))
    const available = questions(updated).filter(
      (i) => !history.includes(i.id) && (!i.skipped || (reviewSkipped && initial.includes(i.id))),
    )
    const candidate =
      updated.items.find((i) => i.id === ahead[0]) ||
      available.find((i) => i.priority === 'Critical' && !p.items.some((q) => q.id === i.id)) ||
      available[0]
    return {
      history,
      ahead,
      next: history.length < clientQuestionLimit ? candidate : undefined,
      remaining: new Set([...available.map((q) => q.id), ...ahead]).size,
    }
  }
  function advance(updated: Project, done: string) {
    const { history, ahead, next } = routeAfter(updated, done)
    if (!next) return go('#choose')
    setTrail(history)
    setFuture(ahead.slice(1))
    pick(next.id)
  }
  if (!current)
    return (
      <div className="br-sheet br-choice">
        <h1>You’ve reviewed the open questions</h1>
        <Button asChild>
          <Link to="#choose">
            Continue to design <ArrowRight />
          </Link>
        </Button>
      </div>
    )
  return (
    <>
      {render(current, advance, (fields, proposed) => {
        const { next, remaining } = routeAfter(proposed, current.id)
        return (
          <Deck
            identity={current.id}
            title={current.title}
            previous={prev?.title || 'Your request'}
            back={back}
            next={next?.title || 'Design options'}
            index={trail.length + 1}
            total={Math.min(clientQuestionLimit, trail.length + 1 + remaining)}
          >
            {fields}
          </Deck>
        )
      })}
      <p className="br-footnote">Up to seven questions per round. Your choices shape what comes next.</p>
    </>
  )
}

function Basics({ p, save, open }: Actions & { open: () => void }) {
  const go = useNavigate()
  const [index, jump] = useState(0)
  const prompt = uiPrompts[index]
  const selected = p.uiPreferences?.[prompt.key]
  const last = index === uiPrompts.length - 1
  return (
    <Deck
      identity={prompt.key}
      title="Design essentials"
      index={index + 1}
      total={uiPrompts.length}
      previous={uiPrompts[index - 1]?.label || 'Technical'}
      next={uiPrompts[index + 1]?.label || 'Your brief'}
      back={() => (index ? jump(index - 1) : go('#technical'))}
    >
      <h3>{prompt.question}</h3>
      <p className="br-hint">
        A few preferences will help your developer. You can leave any choice to them.
      </p>
      <div className="br-preferences">
        {prompt.options.map(([label, type]) => (
          <button
            key={label}
            aria-pressed={selected === label}
            onClick={() => save({ ...p, uiPreferences: { ...p.uiPreferences, [prompt.key]: label } })}
          >
            <MotionSample type={type} />
            {label}
            {selected === label && <Check />}
          </button>
        ))}
      </div>
      <div className="row between">
        <button
          className="link"
          aria-pressed={selected === 'Developer decides'}
          onClick={() => {
            save({
              ...p,
              skipDesign: true,
              uiPreferences: { ...p.uiPreferences, [prompt.key]: 'Developer decides' },
            })
            if (!last) jump(index + 1)
          }}
        >
          {selected === 'Developer decides' ? '✓ ' : ''}Let developer decide
        </button>
        <Button disabled={!selected} onClick={() => (last ? open() : jump(index + 1))}>
          {last ? 'View my brief' : 'Continue'} <ArrowRight />
        </Button>
      </div>
    </Deck>
  )
}

function ChooseDesign({ p, demo, save }: Actions) {
  const go = useNavigate()
  const open = questions(p).filter((q) => !q.skipped)
  return (
    <section className="br-sheet br-choice">
      <span className="br-badge">
        <Palette />
      </span>
      <h1>How would you like to design your website?</h1>
      <p>
        Your answers are in the draft. Choose a layout yourself or leave the design to your developer.
      </p>
      <div className="br-paths">
        <Link to="#design">
          <WandSparkles />
          <strong>Design your website</strong>
          <span>Edit a live preview, choose a theme and add images.</span>
          <ArrowRight />
        </Link>
        <button
          onClick={() => {
            save({ ...p, skipDesign: true })
            go('#technical')
          }}
        >
          <CodeXml />
          <strong>Skip design</strong>
          <span>Let the developer decide. Continue to technical questions.</span>
          <ArrowRight />
        </button>
      </div>
      {open.length > 0 && (
        <Link className="link" to="#questions">
          <MessagesSquare />
          Answer more questions ({open.length}) <ArrowRight />
        </Link>
      )}
      <RoundReview
        p={p}
        demo={demo}
        include={(q) => {
          if (p.items.length >= 250) return
          save({ ...p, items: [...p.items, q] })
          go('#questions', { state: { startId: q.id } })
        }}
      />
    </section>
  )
}

export function Journey(props: Props) {
  const { p, save, demo, open, edit, render, pending } = props
  const location = useLocation(),
    go = useNavigate()
  const page = location.hash.slice(1) || 'overview'
  const stage =
    page === 'choose' ? 'design' : page === 'basics' || page === 'finish' ? 'technical' : page
  const step = steps.findIndex((s) => s[0] === stage)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.key])
  function finish(skipped: boolean) {
    if (skipped) save({ ...p, skipTechnical: true, ...(!p.design ? { skipDesign: true } : {}) })
    if (p.skipDesign || !p.design) go('#basics')
    else go('#finish')
  }
  return (
    <div className="br-journey">
      <header className="br-head">
        <Brand />
        <nav aria-label="Project steps">
          {steps.map(([target, label], i) => (
            <Link
              key={target}
              to={'#' + target}
              state={{ confirmDesign: target === 'technical' }}
              aria-current={i === step ? 'step' : undefined}
            >
              <b>
                {i < step &&
                (i === 0 ||
                  (i === 1 && p.items.some((q) => q.answer)) ||
                  (i === 2 && p.approvedDesign && !p.skipDesign)) ? (
                  <Check />
                ) : (
                  i + 1
                )}
              </b>
              {label}
            </Link>
          ))}
        </nav>
        <BriefChoice p={p} open={open} stage={page} />
      </header>
      <main>
        <div className="br-tools">
          <Link to={demo ? '/' : '/workspace'}>
            <ArrowLeft />
            {p.name}
          </Link>
          <div>
            {!demo && <small>{pending ? 'Saving…' : 'Auto-save on'}</small>}
            {page === 'technical' ? (
              <>
                <Link to="#technical-all">
                  <ListChecks />
                  All technical topics
                </Link>
                <button onClick={() => finish(true)}>
                  Skip Technical <ArrowRight />
                </button>
              </>
            ) : (
              <Link to="#discover">
                <Layers />
                Full workspace
              </Link>
            )}
          </div>
        </div>
        {page === 'overview' && <Overview p={p} edit={edit} />}
        {page === 'questions' && (
          <Interview
            key={location.key}
            p={p}
            render={render}
            startId={location.state?.startId}
            reviewSkipped={location.state?.reviewSkipped || !questions(p).some((i) => !i.skipped)}
          />
        )}
        {page === 'choose' && <ChooseDesign p={p} save={save} demo={demo} />}
        {page === 'technical' && (
          <Technical p={p} save={save} demo={demo} finish={() => finish(false)} />
        )}
        {page === 'basics' && <Basics p={p} save={save} demo={demo} open={open} />}
        {page === 'finish' && (
          <section className="br-sheet br-choice">
            <span className="br-badge">
              <FileText />
            </span>
            <h1>Your brief is ready to review</h1>
            <p>
              Check your decisions, edit the wording and download your project brief. Open questions stay
              visible for your developer.
            </p>
            <Button onClick={open}>
              View my brief <ArrowRight />
            </Button>
            <Link className="link" to="#review">
              Review handover
            </Link>
          </section>
        )}
      </main>
    </div>
  )
}
