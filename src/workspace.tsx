import { ChecklistEditor } from './checklist-editor'
import { kindOf, kinds, scopeKinds, responsibilityOf, type Kind } from './scope'
import { DraftPDF, editedProject, BriefPreview } from './draft'
import { DesignCheck } from './design-check'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import { lazy } from 'react'
import { useBR } from './use-br'
import { projectContext, decodeChoice } from './br'
import { analystInput, usableQuestion } from './analyst'
import { guidance, unknownAnswer } from './language'
import { stageItems, conflicts } from './planning'
import { PlanCheck, RoundReview } from './plan-check'
import { adapt } from './adaptive'
const Handover = lazy(() => import('./handover'))
const Studio = lazy(() => import('./editor/studio'))
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Journey, type QuestionCard } from './journey'
import { Processing, processingDelay } from './processing'
import {
  ArrowRight,
  ArrowLeft,
  Search,
  FileText,
  CheckCircle2,
  CircleHelp,
  CircleAlert,
  MessageSquare,
  Layers,
  Pencil,
  Plus,
  Send,
  Sparkles,
  ChevronDown,
  Box,
  Trash2,
  Eye,
  Check,
  CodeXml,
  Palette,
  RefreshCw,
} from 'lucide-react'
import { Brand, Button, CopyAction, Modal } from './ui'
import {
  analyse,
  ask,
  browserDemo,
  change,
  cloud,
  useAnalysis,
  flush,
  useProjects,
  remoteAI,
} from './api'
import {
  item,
  exampleRequest as example,
  uid,
  groups,
  priorities,
  questions,
  clientQuestions,
  clientQuestionLimit,
  modes,
  readiness,
  brief,
  confirmedBrief,
  draftText,
  draftOutdated,
  checklist,
  questionList,
  type Item,
  type Project,
  type Mode,
} from './model'
import { discover } from './discovery'
import { decide, skip } from './decisions'

const icons = [CheckCircle2, CircleHelp, CircleAlert]
const explanations = [
  'Direct evidence or approved decisions.',
  'Needs more detail or clarification.',
  'Important decisions still open.',
]
function Head({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  children?: ReactNode
}) {
  return (
    <div className="card-head row">
      <span className="tile">{icon}</span>
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {children}
    </div>
  )
}
function Question({
  inline,
  demo,
  q,
  p,
  save,
  next,
  close,
  edit,
}: {
  inline?: QuestionCard
  demo: boolean
  q: Item
  p: Project
  save: (p: Project) => void
  next: (p: Project, id: string) => void
  close: () => void
  edit: () => void
}) {
  const prior = inline && q.approval === 'Approved' ? q.answer : ''
  const previous = q.options.includes(prior)
    ? [prior]
    : q.multi
      ? q.options.filter((s) => prior.split(', ').includes(s))
      : []
  const customText = previous.length
    ? prior
        .split(', ')
        .filter((s) => !previous.includes(s))
        .join(', ')
    : prior
  const [choices, select] = useState<string[]>(previous),
    [other, custom] = useState(!!customText),
    [text, setText] = useState(customText),
    [rec, setRec] = useState(''),
    [err, error] = useState('')
  const context = projectContext(p)
  const br = useBR(JSON.stringify([p.id, context, q]))
  const loading = br.loading
  const [source, labelSource] = useState('')
  const answer = [...choices, ...(other && text.trim() ? [text.trim()] : [])].join(', ')
  const suggested =
    (!!rec && rec === answer) ||
    (!!q.brSuggested && q.answer === answer) ||
    ((q.id.startsWith('idea-') || q.id.startsWith('model-')) && q.suggestion === answer)
  const proposed = inline && answer.trim() ? decide(p, q, answer, suggested) : undefined
  function toggle(o: string) {
    br.clear()
    setRec('')
    if (!q.multi) {
      select([o])
      custom(false)
    } else {
      const exclusive = /^(No variants|Nothing, fixed menu)$/i
      select(
        choices.includes(o)
          ? choices.filter((c) => c !== o)
          : exclusive.test(o)
            ? [o]
            : [...choices.filter((c) => !exclusive.test(c)), o],
      )
    }
  }
  async function selectBR() {
    error('')
    setRec('')
    if (q.id.startsWith('model-') && q.suggestion && q.approval !== 'Rejected' && !q.options.length) {
      custom(true)
      setText(q.suggestion)
      setRec(q.suggestion)
      labelSource('BR review')
      return
    }
    if (
      [
        'sale-kind',
        'meaning',
        'rights',
        'content',
        'tickets',
        'audience',
        'budget',
        'date',
        'vague-asap',
        'follow-call',
        'follow-provider',
        'follow-hours',
        'follow-duration',
        'follow-lengths',
        'follow-notice',
        'follow-sizes',
        'follow-colours',
        'follow-areas',
        'follow-cutoff',
        'follow-return-date',
      ].includes(q.id) ||
      ['Dates', 'Responsibilities'].includes(kindOf(q)) ||
      q.title === 'Budget'
    ) {
      error('Only you can confirm this fact. Skip it to keep it open.')
      return
    }
    const options =
      q.detail === 'Verify this exclusion.' && q.source === 'Request' && !q.options.length
        ? [
            'Exclude ' + q.title.toLowerCase() + ' from the scope',
            'Clarify the limits of the ' + q.title.toLowerCase() + ' exclusion before development',
          ]
        : q.options.filter((o) => !(q.approval === 'Rejected' && o === q.suggestion))
    const base = { demo, context, question: q.question, current: answer.slice(0, 300) }
    const result = await br.run(
      options.length ? { ...base, task: 'pick', options, multi: q.multi } : { ...base, task: 'answer' },
    )
    if (!result) return
    const matches = options.length ? result.options.map((id) => decodeChoice(id, options)) : []
    const proposal = matches.length ? matches.join(', ') : result.options[0]
    labelSource('BR · ' + result.provider)
    setRec(proposal)
    const useListed = matches.length > 0 && q.options.length > 0
    select(useListed ? matches : [])
    custom(!useListed)
    setText(useListed ? '' : proposal)
  }
  const apply = (updated: Project) => {
    save(updated)
    if (!demo && !cloud && q.id === 'sale-kind' && updated.items.find((i) => i.id === q.id)?.answer)
      void analyse(updated)
    next(updated, q.id)
  }
  const content = (
    <>
      <div className="row between">
        <span className="tag">{q.priority}</span>
        <button className="link" onClick={edit}>
          <Pencil />
          Edit question
        </button>
      </div>
      <h3>{q.question}</h3>
      {q.id.startsWith('model-') && q.suggestion && (
        <p className="br-hint">BR suggests an example to consider. {q.suggestion}</p>
      )}
      {guidance(p) === 'Simple' && <small className="br-hint">{simpleHelp(q)}</small>}
      {q.quote && !q.question.includes('“' + q.quote + '”') && <p>“{q.quote}”</p>}
      {q.multi && <small>Select one or more.</small>}
      <div className="options">
        {q.options.map((o) => (
          <label key={o}>
            <input
              type={q.multi ? 'checkbox' : 'radio'}
              name="choice"
              checked={choices.includes(o)}
              onChange={() => toggle(o)}
            />
            {o}
          </label>
        ))}
        {p.mode !== 'Manual' && (
          <button className="br-option" disabled={loading} onClick={selectBR}>
            <Sparkles />
            {loading ? 'Thinking…' : 'Let BR Select'}
          </button>
        )}
        {q.options.length > 0 && (
          <label>
            <input
              name="choice"
              type={q.multi ? 'checkbox' : 'radio'}
              checked={other}
              onChange={() => {
                br.clear()
                custom(!other)
                if (!q.multi) select([])
                setRec('')
              }}
            />
            Other
          </label>
        )}
      </div>
      {(other || !q.options.length) && (
        <textarea
          rows={2}
          maxLength={900}
          aria-label="Your answer"
          placeholder="Type your own answer…"
          value={text}
          onChange={(e) => {
            br.clear()
            custom(true)
            setText(e.target.value)
            setRec('')
          }}
        />
      )}
      {(err || br.error) && <small role="status">{err || br.error}</small>}
      {loading && (
        <button className="link" onClick={br.clear}>
          Cancel suggestion
        </button>
      )}
      {rec && (
        <div className="recommend">
          <b>{source} · Suggested</b>
          <p>{rec}</p>
          <button
            className="link"
            onClick={() =>
              apply({
                ...p,
                items: p.items.map((i) =>
                  i.id === q.id ? { ...i, suggestion: rec, approval: 'Open', skipped: true } : i,
                ),
              })
            }
          >
            Keep as suggestion only
          </button>
        </div>
      )}
      <div className="row between">
        <button className="link" onClick={() => apply(skip(p, q.id))}>
          Skip
        </button>
        <button
          className="link"
          onClick={() => {
            if (inline) {
              save(skip(p))
              close()
            } else if (p.items.some((i) => i.id.startsWith('sale-'))) apply(skip(p))
            else {
              save(skip(p))
              close()
            }
          }}
        >
          Skip All
        </button>
        <Button
          disabled={!answer.trim() || loading}
          onClick={() => apply(proposed ?? decide(p, q, answer, suggested))}
        >
          {unknownAnswer(answer) ? 'Leave open' : rec ? 'Approve' : 'Continue'} <ArrowRight />
        </Button>
      </div>
      <small>Skipped answers stay open. BR suggestions need your approval.</small>
    </>
  )
  return inline ? (
    inline(content, proposed ?? p)
  ) : (
    <Modal title={q.title} close={close}>
      {content}
    </Modal>
  )
}
function simpleHelp(q: Item) {
  const help: Record<string, string> = {
    pages:
      'A page has its own address. For a small business, one page with several sections can be enough.',
    content: 'Think of who has permission to share your photos, logo and written details.',
    complete: 'Imagine trying it on your phone. What would tell you it worked?',
    'booking-path':
      'A request waits for your reply. An instant booking promises the customer a free slot immediately.',
    'booking-fee': 'You can take payment during the visit without handling money on the site.',
    'follow-hours': 'Include closed days, breaks and any different weekend hours.',
    'follow-staff': 'This decides whose free times the customer can choose.',
    'follow-duration': 'Allow enough time to prepare for the next customer.',
    'follow-reply': 'This is how customers will know whether to come in.',
    'sale-stock': 'Choose what a shopper sees when the last item has sold.',
    account: 'Guests can order without creating a password.',
    'class-times': 'Think about what a parent needs to find the right session.',
  }
  return (
    help[q.id] ||
    (q.priority === 'Optional'
      ? 'This is optional. You can come back to it later.'
      : q.multi
        ? 'Pick everything that applies. You can also describe your own choice.'
        : 'Choose what fits your business. If you are unsure, skip this for now.')
  )
}
export function Discovery({ project }: { project?: Project }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [guidedDemo, setGuidedDemo] = useState(false)
  const [processing, processRequest] = useState(false)
  const guided = !!project || guidedDemo
  const guide =
    guided &&
    ['', '#overview', '#questions', '#choose', '#technical', '#basics', '#finish'].includes(
      location.hash,
    )
  const [demo, setDemo] = useState(() => discover(example))
  const p = project || demo,
    save = project ? change : setDemo
  const { pending, error } = useProjects()
  const first =
    !guide && !location.hash && !p.manual && !p.items.some((i) => i.answer)
      ? questions(p).find((i) => i.id.startsWith('sale-') && !i.skipped)
      : undefined
  const [filter, filterBy] = useState<Kind | 'All'>('All')
  const [answered, setAnswered] = useState(0)
  const [returnTo, goBack] = useState('')
  function manageChecklist() {
    goBack(dialog)
    set('Edit checklist')
  }
  const [dialog, set] = useState(first ? 'Answer' : ''),
    [draft, edit] = useState<Item | undefined>(first),
    [note, setNote] = useState(''),
    [value, input] = useState(''),
    [taskId, setTask] = useState(''),
    [more, expand] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [msg, say] = useState(''),
    [focus, setFocus] = useState(''),
    [sent, setSent] = useState(false)
  const analysis = useAnalysis((s) => s.reviews[p.id])
  const insight = p.items.find((i) => i.id === 'br-review' && i.approval === 'Open')
  const resolved = stageItems(p)
  const qs = questions(p),
    open = qs.filter((q) => !q.skipped),
    suggestions = resolved.filter(
      (i) => i.status !== 'Confirmed' && i.suggestion && i.approval !== 'Rejected',
    )
  const generated = brief(p),
    document = dialog === 'Confirmed brief' ? confirmedBrief(p) : draftText(p)
  const filtered = filter === 'All' ? resolved : resolved.filter((i) => kindOf(i) === filter)
  const completed = p.tasks.filter((t) => t.done).length
  const outdated = draftOutdated(p, generated)
  const close = () => {
    set('')
    edit(undefined)
  }
  function update(i: Item) {
    save({ ...p, items: p.items.map((a) => (a.id === i.id ? i : a)) })
  }
  function question(q: Item, progress = 0) {
    setAnswered(progress)
    edit(q)
    set('Answer')
  }
  const handledLink = useRef('')
  useEffect(() => {
    if (
      location.hash !== '#discover' ||
      !location.state?.answerId ||
      handledLink.current === location.key
    )
      return
    const target = p.items.find((i) => i.id === location.state.answerId)
    if (target) {
      handledLink.current = location.key
      question(target)
    }
  }, [location.key, location.hash, location.state?.answerId, p.items])
  function next(updated: Project, id: string) {
    const rest = questions(updated).filter((q) => !q.skipped && q.id !== id)
    const related = rest.find((q) => q.priority === 'Critical' && !p.items.some((i) => i.id === q.id))
    if (rest.length && answered + 1 < clientQuestionLimit) question(related || rest[0], answered + 1)
    else set('Draft brief')
  }
  function editRow(i: Item) {
    edit(i)
    set('Edit requirement')
  }
  function openText(title: string, text = '') {
    input(text)
    set(title)
  }
  function manageTask(id = '', text = '') {
    setTask(id)
    openText('Deliverable', text)
  }
  const top = clientQuestions(p)
  function addFollowup() {
    if (!note.trim()) return
    const added = item('Client follow-up', {
      source: 'Follow-up',
      detail: note.trim(),
      status: 'Unclear',
      question: 'What does this change in the brief?',
    })
    save({ ...p, notes: [...p.notes, note.trim()], items: [...p.items, added] })
    setNote('')
    editRow(added)
  }
  async function askBR() {
    wait(true)
    say('')
    try {
      const a = await ask(analystInput(p, !project, focus))
      if (!usableQuestion(p, a)) {
        say('That topic was already covered or outside the scope. Try a different focus.')
        return
      }
      edit(
        item(a.topic, { question: a.question, suggestion: a.suggestion, quote: a.quote, source: 'BR' }),
      )
      set('BR suggestion')
    } catch (e) {
      say((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const check =
    location.state?.confirmDesign && p.design && !p.skipDesign && !p.designQA?.confirmed ? (
      <DesignCheck
        key={location.key}
        p={p}
        save={save}
        auto
        openBrief={guide ? () => set('Draft brief') : undefined}
      />
    ) : null
  if (location.hash === '#review' || location.hash.startsWith('#handover'))
    return (
      <>
        <Handover p={p} save={save} demo={!project || browserDemo()} />
        {check}
      </>
    )
  if (!guide && ['#design', '#technical', '#technical-all'].includes(location.hash))
    return (
      <>
        <Studio
          project={p}
          guided={guided}
          demo={!project || browserDemo()}
          save={save}
          tech={location.hash !== '#design'}
        />
        {check}
      </>
    )
  return (
    <div className={guide ? 'guided-workspace' : 'discovery'}>
      {processing && <Processing />}
      {check}
      {guide ? (
        <Journey
          p={p}
          demo={!project}
          pending={!!pending}
          save={save}
          open={() => set('Draft brief')}
          edit={editRow}
          render={(q, advance, card) => (
            <Question
              key={q.id}
              inline={card}
              demo={!project}
              q={q}
              p={p}
              save={save}
              next={advance}
              edit={() => editRow(q)}
              close={() => navigate('#choose')}
            />
          )}
        />
      ) : (
        <>
          <header className="work-head row between">
            <Brand />
            <nav className="row">
              {guided ? (
                <Link className="active" to="#overview">
                  <Search />
                  Guided view
                </Link>
              ) : (
                <span className="active">
                  <Search />
                  Discover
                </span>
              )}
              <Link to="#design">
                <Palette />
                Design
              </Link>
              <Link state={{ confirmDesign: !!p.design }} to="#technical">
                <CodeXml />
                Technical
              </Link>
              <Link state={{ confirmDesign: true }} to="#handover">
                <FileText />
                Handover
              </Link>
            </nav>
            <div className="row">
              {project ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    void flush()
                      .then(() => {
                        setSent(true)
                        setTimeout(() => setSent(false), 2200)
                      })
                      .catch(() => {})
                  }}
                >
                  {pending ? 'Saving…' : sent ? 'Saved ✓' : 'Save Draft'}
                </Button>
              ) : (
                <Link to="/signup" className="link">
                  Sign up
                </Link>
              )}
              <Button onClick={() => set('Draft brief')}>
                View Brief <ArrowRight />
              </Button>
            </div>
          </header>
          <main>
            <div className="work-title row between">
              <div>
                <Link to={project ? '/workspace' : '/'} className="link">
                  <ArrowLeft />
                  {project ? p.name : 'Interactive demo · Changes are temporary'}
                </Link>
                <h1>Requirement Discovery</h1>
                <p>Turn a client request into a clear, actionable project brief.</p>
              </div>
              <div className="row">
                <Button asChild>
                  <Link to="#design">
                    Design <ArrowRight />
                  </Link>
                </Button>
                <small title="Confirmed requirements divided by total requirements">
                  {readiness(p)}% clear{project && !pending && !error ? ' · Saved' : ''}
                </small>
                <label className="guidance-select">
                  Guidance
                  <select
                    aria-label="Question guidance"
                    value={p.guidance || 'Auto'}
                    onChange={(e) =>
                      save({
                        ...p,
                        guidance:
                          e.target.value === 'Auto'
                            ? undefined
                            : (e.target.value as Project['guidance']),
                      })
                    }
                  >
                    <option value="Auto">Auto · {guidance(p)}</option>
                    <option>Simple</option>
                    <option>Detailed</option>
                  </select>
                </label>
                <select
                  aria-label="Assistance mode"
                  value={p.mode}
                  onChange={(e) => {
                    const mode = e.target.value as Mode
                    save({ ...(mode === 'Let BR Decide' ? skip(p) : p), mode })
                  }}
                >
                  {modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                {p.mode !== 'Manual' && (
                  <Button
                    variant="soft"
                    onClick={() => {
                      say('')
                      set('Ask BR')
                    }}
                  >
                    <Sparkles />
                    Ask BR
                  </Button>
                )}
              </div>
            </div>
            <div className="board">
              <section className="panel request">
                <Head
                  title="Client Request"
                  subtitle="Original wording, preserved"
                  icon={<MessageSquare />}
                >
                  {project ? (
                    <Link className="link" to="/workspace">
                      New <Plus />
                    </Link>
                  ) : (
                    <button className="link" onClick={() => openText('Try another request')}>
                      Paste New
                    </button>
                  )}
                </Head>
                <div className="request-content">
                  <div className="row">
                    <span className="avatar">C</span>
                    <div>
                      <b>Client</b>
                      <small>Original request</small>
                    </div>
                  </div>
                  <p>{p.request}</p>
                  {p.notes.map((n, i) => (
                    <p key={i}>{n}</p>
                  ))}
                </div>
                {p.mode !== 'Manual' && (insight || analysis) && (
                  <div className="recommend m-4" aria-live="polite">
                    <b className="row">
                      <Sparkles />
                      BR review
                    </b>
                    {insight ? (
                      <>
                        <p className="my-2">{insight.question}</p>
                        <div className="row">
                          <button className="link" onClick={() => question(insight)}>
                            Review
                          </button>
                          <button
                            className="link"
                            onClick={() => save({ ...p, items: p.items.filter((i) => i !== insight) })}
                          >
                            Dismiss
                          </button>
                        </div>
                      </>
                    ) : (
                      <small>{analysis}</small>
                    )}
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    addFollowup()
                  }}
                >
                  <textarea
                    aria-label="Follow-up"
                    maxLength={500}
                    placeholder="Add a follow-up or more details…"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <div className="row between">
                    <small>Original stays unchanged</small>
                    <Button disabled={!note.trim()} aria-label="Add follow-up">
                      <Send />
                    </Button>
                  </div>
                </form>
              </section>
              <section className="panel extracted">
                <Head
                  title="Extracted Requirements"
                  subtitle="Review the evidence and fill in gaps"
                  icon={<Layers />}
                >
                  <button
                    className="link"
                    onClick={() =>
                      editRow(
                        item('', { source: 'Client', kind: filter === 'All' ? 'Features' : filter }),
                      )
                    }
                  >
                    <Plus />
                    Add
                  </button>
                </Head>
                <div className="scope-filters" role="group" aria-label="Filter requirements">
                  {(['All', ...scopeKinds] as const).map((k) => {
                    const count =
                      k === 'All' ? p.items.length : p.items.filter((i) => kindOf(i) === k).length
                    return (
                      <button
                        key={k}
                        aria-pressed={filter === k}
                        aria-label={k}
                        onClick={() => filterBy(k)}
                      >
                        {k} <span>{count}</span>
                      </button>
                    )
                  })}
                </div>
                {filtered.length === 0 && (
                  <p className="scope-empty">No {filter.toLowerCase()} found. Use Add to record one.</p>
                )}
                {groups.map((g, n) => {
                  const rows = filtered.filter((i) => i.status === g),
                    Icon = icons[n],
                    limit = filter !== 'All' ? rows.length : n ? 3 : 4
                  if (filter !== 'All' && !rows.length) return null
                  return (
                    <div key={g} className={'group group' + n}>
                      <div className="row">
                        <Icon />
                        <div>
                          <h3>{g}</h3>
                          <small>{explanations[n]}</small>
                        </div>
                        <b>{rows.length}</b>
                      </div>
                      {rows.slice(0, more.includes(g) ? undefined : limit).map((i) => (
                        <button className="requirement" key={i.id} onClick={() => editRow(i)}>
                          <Icon />
                          <span>
                            <b>{i.title}</b>
                            {filter === 'All' && kindOf(i) !== 'Context' && (
                              <em className="scope-type">{kindOf(i)}</em>
                            )}
                            <small>
                              {n === 0
                                ? i.approval === 'Evidence'
                                  ? '“' + i.quote + '”'
                                  : i.detail + ' · Approved'
                                : n === 1
                                  ? (i.quote ? '“' + i.quote + '” — ' : '') + i.detail
                                  : i.question || i.detail}
                            </small>
                          </span>
                          <Pencil />
                        </button>
                      ))}
                      {rows.length > limit && (
                        <button
                          className="link"
                          onClick={() =>
                            expand(more.includes(g) ? more.filter((x) => x !== g) : [...more, g])
                          }
                        >
                          {more.includes(g) ? 'Show less' : 'Show all ' + rows.length}
                          <ChevronDown />
                        </button>
                      )}
                    </div>
                  )
                })}
              </section>
              <aside className="stack">
                {!!conflicts(p).length && <PlanCheck p={p} review={(q) => question(q)} />}
                <section className="panel questions">
                  <Head
                    title="Prioritised Questions"
                    subtitle={open.length + ' to answer · ' + (qs.length - open.length) + ' skipped'}
                    icon={<MessageSquare />}
                  />
                  {top.length > 0 && (
                    <div className="client-questions">
                      <b>{top.length} for the client</b>
                      <CopyAction value={questionList(p, top)} label="Copy questions" />
                    </div>
                  )}
                  <div className="priority-list">
                    {top.map((q, i) => (
                      <button key={q.id} className="question" onClick={() => question(q)}>
                        <span>{i + 1}</span>
                        <div>
                          <b>{q.title}</b>
                          <p>{q.question}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="row between question-nav">
                    <button className="link" onClick={() => set('Questions')}>
                      View all ({qs.length})
                    </button>
                    {open.length > 0 && (
                      <button
                        className="link"
                        onClick={() => {
                          save(skip(p))
                          set('Draft brief')
                        }}
                      >
                        Skip All
                      </button>
                    )}
                    <button
                      className="link"
                      aria-label="Add question"
                      onClick={() => editRow(item('', { source: 'Client' }))}
                    >
                      <Plus />
                      Add
                    </button>
                  </div>
                </section>
                <section className="panel tasks">
                  <Head
                    title="Project checklist"
                    subtitle={completed + ' of ' + p.tasks.length + ' complete'}
                    icon={<Box />}
                  >
                    <button
                      className="icon"
                      aria-label="Add deliverable"
                      disabled={p.tasks.length >= 200}
                      onClick={() => manageTask()}
                    >
                      <Plus />
                    </button>
                  </Head>
                  <div className="check-actions">
                    <progress
                      aria-label="Checklist progress"
                      max={p.tasks.length || 1}
                      value={completed}
                    />
                    <button className="link" onClick={manageChecklist}>
                      Edit checklist
                    </button>
                  </div>
                  <div className="task-scroll">
                    {p.tasks.map((t) => (
                      <div className={'task' + (t.done ? ' is-done' : '')} key={t.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={t.done}
                            onChange={() =>
                              save({
                                ...p,
                                tasks: p.tasks.map((a) => (a.id === t.id ? { ...t, done: !t.done } : a)),
                              })
                            }
                          />
                          {t.title}
                        </label>
                        <button
                          className="icon"
                          aria-label={'Edit ' + t.title}
                          onClick={() => manageTask(t.id, t.title)}
                        >
                          <Pencil />
                        </button>
                      </div>
                    ))}
                  </div>
                  {!p.tasks.length && <p>Confirm requirements or add your first task.</p>}
                  <CopyAction label="Copy checklist" value={checklist(p)} />
                </section>
                {p.mode !== 'Manual' && (
                  <Button variant="soft" onClick={() => set('BR suggestions')}>
                    <Sparkles /> Review BR suggestions ({suggestions.length})
                  </Button>
                )}
              </aside>
            </div>
            <section className="panel briefbar row between">
              <Head
                title="Draft Brief"
                subtitle={
                  outdated
                    ? 'Decisions changed. Your manual edits are preserved.'
                    : 'Review the current requirements, decisions and open questions.'
                }
                icon={<FileText />}
              />
              <div className="row">
                <Button variant="outline" onClick={() => set('Draft brief')}>
                  <Eye />
                  Preview
                </Button>
                <Button onClick={() => openText('Edit brief', document)}>
                  <Pencil />
                  Edit Brief
                </Button>
              </div>
            </section>
          </main>
        </>
      )}
      {dialog === 'Answer' && draft && (
        <Question
          demo={!project}
          key={draft.id}
          q={draft}
          p={p}
          save={save}
          close={close}
          next={next}
          edit={() => editRow(draft)}
        />
      )}
      {dialog && dialog !== 'Answer' && (
        <Modal
          title={dialog}
          close={close}
          wide={['Draft brief', 'Confirmed brief', 'Edit checklist', 'Edit brief'].includes(dialog)}
        >
          {dialog === 'Questions' && (
            <>
              <div className="row between" style={{ flexWrap: 'wrap' }}>
                <CopyAction value={questionList(p, top)} label="Copy questions" />
                {qs.length > top.length && (
                  <CopyAction value={questionList(p)} label={'Copy all (' + qs.length + ')'} />
                )}
                <button
                  className="link"
                  onClick={() => {
                    save(skip(p))
                    set('Draft brief')
                  }}
                >
                  Skip All
                </button>
              </div>
              {[...top, ...qs.filter((q) => !top.includes(q))].map((q, index) => (
                <div key={q.id}>
                  {index === 0 && <h3>Client questions ({top.length})</h3>}
                  {index === top.length && <h3>Additional questions ({qs.length - top.length})</h3>}
                  <div className="row between">
                    <button className="text-left" onClick={() => question(q)}>
                      <small>
                        {q.priority}
                        {q.skipped ? ' · Skipped' : ''}
                      </small>
                      <p>{q.question}</p>
                    </button>
                    <button className="icon" aria-label={'Edit ' + q.title} onClick={() => editRow(q)}>
                      <Pencil />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
          {dialog === 'Edit requirement' && draft && (
            <>
              <label>
                Requirement
                <input
                  maxLength={120}
                  value={draft.title}
                  onChange={(e) => edit({ ...draft, title: e.target.value })}
                />
              </label>
              <label>
                Category
                <select
                  value={kindOf(draft)}
                  onChange={(e) => edit({ ...draft, kind: e.target.value as Kind, owner: undefined })}
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {kindOf(draft) === 'Responsibilities' && (
                <label>
                  Responsible party
                  <select
                    value={responsibilityOf(draft)}
                    onChange={(e) => edit({ ...draft, owner: e.target.value as Item['owner'] })}
                  >
                    <option>Client</option>
                    <option>Developer</option>
                    <option>Other</option>
                  </select>
                </label>
              )}
              {draft.quote && <p>Original evidence — “{draft.quote}”</p>}
              <label>
                Details or decision
                <textarea
                  rows={3}
                  value={draft.detail}
                  maxLength={1000}
                  onChange={(e) => edit({ ...draft, detail: e.target.value })}
                />
              </label>
              <label>
                Status
                <select
                  value={draft.status}
                  onChange={(e) => {
                    const status = e.target.value as Item['status']
                    const placeholder =
                      draft.detail === 'To be confirmed' ||
                      (draft.source === 'Request' &&
                        draft.status === 'Unclear' &&
                        draft.detail === p.items.find((i) => i.id === draft.id)?.detail)
                    edit({
                      ...draft,
                      status,
                      detail: status === 'Confirmed' && placeholder ? '' : draft.detail,
                    })
                  }}
                >
                  {groups.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              {draft.status !== 'Confirmed' && (
                <>
                  <label>
                    Client question
                    <input
                      value={draft.question}
                      maxLength={500}
                      onChange={(e) => edit({ ...draft, question: e.target.value })}
                    />
                  </label>
                  <label>
                    Priority
                    <select
                      value={draft.priority}
                      onChange={(e) => edit({ ...draft, priority: e.target.value as Item['priority'] })}
                    >
                      {priorities.map((priority) => (
                        <option key={priority}>{priority}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <Button
                disabled={
                  !draft.title.trim() ||
                  (draft.status === 'Confirmed' &&
                    (!draft.detail.trim() || /^to be confirmed$/i.test(draft.detail.trim())))
                }
                onClick={() => {
                  const confirmed = draft.status === 'Confirmed'
                  const row = {
                    ...draft,
                    kind: kindOf(draft),
                    owner:
                      kindOf(draft) === 'Responsibilities'
                        ? (responsibilityOf(draft) as Item['owner'])
                        : undefined,
                    source: 'Client' as const,
                    answer: '',
                    approval: 'Open' as const,
                  }
                  const items = p.items.some((i) => i.id === row.id)
                    ? p.items.map((i) => (i.id === row.id ? row : i))
                    : [...p.items, row]
                  save(
                    confirmed
                      ? decide(
                          p.items.some((i) => i.id === row.id) ? p : { ...p, items },
                          row,
                          row.detail,
                          !!draft.brSuggested && draft.answer === row.detail,
                        )
                      : adapt({ ...p, items, tasks: p.tasks.filter((t) => t.link !== row.id) }),
                  )
                  close()
                }}
              >
                {draft.status === 'Confirmed' ? 'Approve decision' : 'Save changes'}
              </Button>
              {draft.question && draft.status !== 'Confirmed' && (
                <button
                  className="link"
                  onClick={() => {
                    if (!draft.title.trim()) return
                    const row: Item = { ...draft, answer: '', approval: 'Open', source: 'Client' }
                    const items = p.items.some((i) => i.id === row.id)
                      ? p.items.map((i) => (i.id === row.id ? row : i))
                      : [...p.items, row]
                    save(adapt({ ...p, items, tasks: p.tasks.filter((t) => t.link !== row.id) }))
                    question(row)
                  }}
                >
                  Answer question <ArrowRight />
                </button>
              )}
            </>
          )}
          {dialog === 'Edit checklist' && (
            <ChecklistEditor
              p={p}
              onSave={(tasks) => {
                save({ ...p, tasks })
                set(returnTo)
              }}
              cancel={() => set(returnTo)}
            />
          )}
          {dialog === 'Deliverable' && (
            <>
              <label>
                Checklist item
                <input value={value} maxLength={2000} onChange={(e) => input(e.target.value)} />
              </label>
              <Button
                disabled={!value.trim()}
                onClick={() => {
                  save({
                    ...p,
                    tasks: taskId
                      ? p.tasks.map((t) => (t.id === taskId ? { ...t, title: value } : t))
                      : [...p.tasks, { id: uid(), title: value, link: '', done: false }],
                  })
                  close()
                }}
              >
                Save deliverable
              </Button>
              {taskId && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    save({ ...p, tasks: p.tasks.filter((t) => t.id !== taskId) })
                    close()
                  }}
                >
                  <Trash2 />
                  Remove
                </Button>
              )}
            </>
          )}
          {dialog === 'BR suggestions' && (
            <>
              {!suggestions.length && <p>No suggestions pending.</p>}
              {suggestions.map((i) => (
                <div className="recommend" key={i.id}>
                  <b>{i.title}</b>
                  <p>{i.suggestion}</p>
                  <div className="row">
                    <button className="link" onClick={() => save(decide(p, i, i.suggestion, true))}>
                      <Check />
                      Approve
                    </button>
                    <button
                      className="link"
                      onClick={() => update({ ...i, approval: 'Rejected', skipped: false })}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
          {(dialog === 'Draft brief' || dialog === 'Confirmed brief') && (
            <>
              <div className="draft-choice">
                <div>
                  <b>
                    {dialog === 'Confirmed brief'
                      ? 'Confirmed details only'
                      : p.manual === null
                        ? 'Full project record'
                        : 'Your edited draft'}
                  </b>
                  <small>
                    {dialog === 'Confirmed brief'
                      ? 'Open fields show “To be confirmed”. Editing this version updates your saved draft.'
                      : 'Use the confirmed brief to share agreed work and outstanding questions.'}
                  </small>
                </div>
                <button
                  className="link"
                  onClick={() => set(dialog === 'Confirmed brief' ? 'Draft brief' : 'Confirmed brief')}
                >
                  {dialog === 'Confirmed brief' ? 'Back to draft' : 'Confirmed brief'}
                </button>
              </div>
              <div className="row between" style={{ flexWrap: 'wrap' }}>
                <DraftPDF p={p} text={document} confirmedOnly={dialog === 'Confirmed brief'} />
                <button className="link" onClick={manageChecklist}>
                  Edit checklist
                </button>
                <Button asChild>
                  <Link onClick={close} state={{ confirmDesign: true }} to="#review">
                    Review &amp; approve
                  </Link>
                </Button>
                <CopyAction label="Copy brief" value={document} />
                <Button onClick={() => openText('Edit brief', document)}>Edit Brief</Button>
              </div>
              {dialog === 'Draft brief' && outdated && (
                <details>
                  <summary>New decisions will follow your edited text in the PDF</summary>
                  <pre>{generated}</pre>
                </details>
              )}
              <PlanCheck p={p} review={(q) => question(q)} />
              {dialog === 'Draft brief' && (
                <RoundReview
                  p={p}
                  demo={!project}
                  include={(q) => {
                    if (p.items.length >= 250) return
                    save({ ...p, items: [...p.items, q] })
                    question(q)
                  }}
                />
              )}
              <BriefPreview text={document} />
              <Button asChild>
                <Link onClick={close} to="#design">
                  <Palette />
                  Continue to Design
                </Link>
              </Button>
            </>
          )}
          {dialog === 'Edit brief' && (
            <>
              <textarea
                rows={18}
                aria-label="Editable brief"
                maxLength={60000}
                value={value}
                onChange={(e) => input(e.target.value)}
              />
              <small>
                Saved text goes into your final brief. Later decisions stay separate and are included in
                the PDF.
              </small>
              <div className="row between" style={{ flexWrap: 'wrap' }}>
                <button
                  className="link"
                  onClick={() => {
                    if (window.confirm('Replace manual edits with the latest automatic draft?')) {
                      save({ ...p, manual: null, base: null })
                      close()
                    }
                  }}
                >
                  <RefreshCw />
                  Restore automatic draft
                </button>
                <DraftPDF p={p} text={value} />
                <Button
                  disabled={!value.trim() || value.length > 60000}
                  onClick={() => {
                    save(editedProject(p, value))
                    close()
                  }}
                >
                  Save brief
                </Button>
              </div>
            </>
          )}
          {dialog === 'Try another request' && (
            <>
              <textarea
                rows={6}
                maxLength={8000}
                placeholder="Paste a project request"
                value={value}
                onChange={(e) => input(e.target.value)}
              />
              <Button
                disabled={!value.trim()}
                onClick={async () => {
                  const created = discover(value)
                  close()
                  processRequest(true)
                  await processingDelay()
                  processRequest(false)
                  setGuidedDemo(true)
                  setDemo(created)
                  filterBy('All')
                  expand([])
                  navigate('#overview')
                }}
              >
                Analyse request
              </Button>
            </>
          )}
          {dialog === 'Ask BR' && (
            <>
              <label>
                What should BR clarify?
                <textarea
                  placeholder="e.g. How should voting work?"
                  value={focus}
                  maxLength={500}
                  onChange={(e) => setFocus(e.target.value)}
                />
              </label>
              <small>
                {cloud
                  ? 'This sends the request, follow-ups and answers to ' + remoteAI + '.'
                  : 'This uses a model on your computer. No request is sent outside this machine.'}
              </small>
              {msg && <p role="alert">{msg}</p>}
              <Button disabled={busy} onClick={askBR}>
                <Sparkles />
                {busy ? 'Thinking…' : 'Suggest next question'}
              </Button>
            </>
          )}
          {dialog === 'BR suggestion' && draft && (
            <>
              <h3>{draft.question}</h3>
              {draft.quote && <p>Source — “{draft.quote}”</p>}
              <div className="recommend">{draft.suggestion}</div>
              <Button
                onClick={() => {
                  save({ ...p, items: [...p.items, draft] })
                  question(draft)
                }}
              >
                Add question and review
              </Button>
              <Button variant="outline" onClick={close}>
                Reject
              </Button>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
