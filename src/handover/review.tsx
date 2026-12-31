import { useState, useMemo, lazy, Suspense } from 'react'
import { decide } from '../decisions'
import { stages } from '../decision-log'
import { DraftPDF } from '../draft'
import { DesignCheck } from '../design-check'
import { PlanCheck } from '../plan-check'
import { stageItems } from '../planning'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, FileCheck2, Plus, Trash2, Save, Eye, Pencil, LockKeyhole } from 'lucide-react'
import { Brand, Button, Modal, CopyAction } from '../ui'
import { type Project, uid, projectSchema } from '../model'
import { useProjects, flush } from '../api'
import { defaultReview, compile, deliveryDesign } from './document'
import { plain, section, version, type Heading, type Snapshot } from './contract'
import { publish } from './service'
const DesignPreview = lazy(() => import('./visual'))
const generatedFields = [
  'Version information',
  'Development prompt',
  'Original project request',
  'Project name',
]
export function DocumentView({ s, edit }: { s: Snapshot; edit?: (h: Heading) => void }) {
  return (
    <div className="br-document">
      {s.sections.map(({ heading, body }, i) => (
        <section key={heading}>
          <div className="row between">
            <h3>
              <small>{String(i + 1).padStart(2, '0')}</small>
              {heading}
            </h3>
            {edit && !generatedFields.includes(heading) && body.length <= 60000 && (
              <button title={'Edit ' + heading} onClick={() => edit(heading)}>
                <Pencil />
              </button>
            )}
          </div>
          {body.length > 750 ? (
            <details>
              <summary>Read {heading.toLowerCase()}</summary>
              <p>{body}</p>
            </details>
          ) : (
            <p>{body}</p>
          )}
        </section>
      ))}
    </div>
  )
}
export function Review({
  p,
  save,
  demo,
  author,
  next,
  approved,
  latest,
}: {
  p: Project
  save: (a: Project) => void
  demo: boolean
  author: string
  next: number
  approved: (id: string) => void
  latest?: string
}) {
  const [dialog, show] = useState(''),
    [text, type] = useState(''),
    [task, write] = useState(''),
    [busy, wait] = useState(''),
    [error, fail] = useState(''),
    [note, say] = useState('')
  const changes = useProjects(),
    review = p.review || defaultReview
  const record = useMemo(() => compile(p, author, next), [p, author, next])
  const d = useMemo(() => (p.skipDesign ? undefined : deliveryDesign(p.design || p.approvedDesign)), [p])
  function patch(value: Partial<typeof review>) {
    save({ ...p, review: { ...review, ...value } })
  }
  function edit(h: Heading) {
    type(
      h === 'Project overview'
        ? review.overrides?.[h] || review.notes[h] || p.request
        : section(record, h),
    )
    show(h)
  }
  async function approve() {
    wait('Saving your draft…')
    fail('')
    try {
      if (!demo) await flush()
      const current = demo ? p : useProjects.getState().projects.find((a) => a.id === p.id)
      const content = (a: Project) =>
        JSON.stringify(projectSchema.parse({ ...a, revision: 0, updated: 0 }))
      if (!current || content(p) !== content(current))
        throw Error('Your draft changed. Please review the latest content and try again.')
      const s = compile(current, author, next)
      wait('Preparing export…')
      const { bundle } = await import('./bundle')
      const result = await bundle(current, s, wait)
      wait('Saving the approved version…')
      const id = await publish(result.snapshot, result.zip, demo)
      approved(id)
    } catch (e) {
      fail((e as Error).message)
      show('')
    } finally {
      wait('')
    }
  }
  const close = () => {
    if (!busy) show('')
  }
  const tasks = (list: Project['tasks']) => save({ ...p, tasks: list })
  return (
    <div className="review-shell">
      <header className="row between">
        <Brand />
        <div className="row">
          <Link to="#discover">Discover</Link>
          <Link to="#design">Design</Link>
          <Link to="#technical">Technical</Link>
          {latest && <Link to={'#handover/' + latest}>Approved versions</Link>}
        </div>
        <span>
          {demo
            ? 'Demo · temporary'
            : changes.error
              ? 'Save failed'
              : changes.pending
                ? 'Saving…'
                : 'Draft saved'}
        </span>
      </header>
      <main>
        <div className="row between">
          <div>
            <Link className="link" to="#discover">
              <ArrowLeft /> {p.name}
            </Link>
            <h1>Review final brief</h1>
            <p>Check the scope, design and open decisions before approving {version(record)}.</p>
          </div>
          <div className="row">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  if (!demo) await flush()
                  say(demo ? 'Demo draft kept until reload.' : 'Saved draft.')
                } catch (e) {
                  fail((e as Error).message)
                }
              }}
            >
              <Save />
              Save draft
            </Button>
            <Button
              disabled={!!busy || !!changes.error}
              onClick={() => {
                fail('')
                show('Approve version')
              }}
            >
              <FileCheck2 />
              Approve current version
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {note && <p role="status">{note}</p>}
        <div className="review-grid">
          <div className="panel">
            <div className="row between">
              <h2>Project brief</h2>
              <CopyAction value={plain(record)} label="Copy brief" />
            </div>
            <small>
              Edit a section with its pencil. Edited sections stay fixed until you restore them.
            </small>
            <ul className="review-progress">
              {stages(p).map((stage) => (
                <li key={stage}>{stage}</li>
              ))}
            </ul>
            <DocumentView s={record} edit={edit} />
          </div>
          <aside className="stack">
            <section className="panel stack">
              <h3>Version {version(record)} · Draft</h3>
              <p className="row">
                <LockKeyhole />
                Private until you share it. Approval creates a PDF and an asset package.
              </p>
              {d ? (
                <>
                  <b>{d.template}</b>
                  <p>
                    {d.theme.theme} · {d.pages.length} pages · {d.assets.length} included files
                  </p>
                  <div className="br-palette">
                    {record.palette.map((a, i) => (
                      <i key={i} style={{ background: a }} title={a} />
                    ))}
                  </div>
                  <Button variant="outline" onClick={() => show('Visual preview')}>
                    <Eye />
                    Review pages
                  </Button>
                  {JSON.stringify(p.approvedDesign) !== JSON.stringify(p.design) && (
                    <small>
                      Approval will freeze the current visual draft. The previous design approval stays
                      in the editor.
                    </small>
                  )}
                  {d.assets.map((a) => (
                    <small key={a.id}>
                      {a.name} {a.reference}
                    </small>
                  ))}
                  {p.design?.assets.some((a) => !a.include) && (
                    <p>Excluded files are removed from the export, including its previews.</p>
                  )}
                </>
              ) : (
                <p>
                  {p.skipDesign
                    ? 'The design was skipped. Pages and assets will stay out of this brief.'
                    : 'This brief has no visual pages yet.'}{' '}
                  <Link to="#design" className="link">
                    Open Design
                  </Link>
                </p>
              )}
              {p.manual !== null && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={review.includeManual}
                    onChange={(e) => patch({ includeManual: e.target.checked })}
                  />
                  Include the separately edited client text with this brief
                </label>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  type(review.instruction)
                  show('Edit development prompt')
                }}
              >
                Edit development prompt
              </Button>
              <PlanCheck p={p} />
              <DraftPDF p={p} structured text={plain(record)} />
              <DesignCheck p={p} save={save} />
              <CopyAction label="Copy draft prompt" value={section(record, 'Development prompt')} />
            </section>
            <section className="panel stack">
              <h3>Project checklist</h3>
              <small>
                {p.tasks.filter((t) => t.done).length} of {p.tasks.length} complete
              </small>
              {review.overrides?.['Deliverables checklist'] && (
                <p>
                  This brief has a custom checklist. Restore the generated section to show task changes
                  in the export.
                </p>
              )}
              {p.tasks.map((t, i) => (
                <div className="row" key={t.id}>
                  <input
                    type="checkbox"
                    aria-label={'Complete task ' + (i + 1)}
                    checked={t.done}
                    onChange={() =>
                      tasks(p.tasks.map((a) => (a.id === t.id ? { ...a, done: !a.done } : a)))
                    }
                  />
                  <input
                    aria-label={'Deliverable ' + (i + 1)}
                    defaultValue={t.title}
                    maxLength={2000}
                    onBlur={(e) => {
                      const title = e.target.value.trim() || t.title
                      e.target.value = title
                      if (t.title !== title) tasks(p.tasks.map((a) => (a === t ? { ...a, title } : a)))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur()
                    }}
                  />
                  <button
                    title={'Remove ' + t.title}
                    onClick={() => tasks(p.tasks.filter((a) => a !== t))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (task.trim() && p.tasks.length < 200) {
                    tasks([...p.tasks, { id: uid(), title: task.trim(), done: false, link: '' }])
                    write('')
                  }
                }}
              >
                <input
                  placeholder="Add a deliverable"
                  maxLength={2000}
                  value={task}
                  onChange={(e) => write(e.target.value)}
                />
                <button aria-label="Add deliverable" disabled={p.tasks.length >= 200 || !task.trim()}>
                  <Plus />
                </button>
              </form>
              <CopyAction label="Copy checklist" value={section(record, 'Deliverables checklist')} />
              {stageItems(p)
                .filter(
                  (q) =>
                    q.suggestion &&
                    q.status !== 'Confirmed' &&
                    q.approval !== 'Rejected' &&
                    !p.tasks.some((t) => t.title === q.suggestion) &&
                    /page|section|feature|deliver/i.test(q.title),
                )
                .map((q) => (
                  <button
                    key={q.id}
                    className="link"
                    onClick={() => save(decide(p, q, q.suggestion, true))}
                  >
                    <Plus />
                    Approve suggestion · {q.suggestion}
                  </button>
                ))}
            </section>
            <section className="panel stack">
              <h3>Still to confirm</h3>
              <p style={{ whiteSpace: 'pre-line' }}>
                {section(record, 'Risks and unresolved decisions')}
              </p>
            </section>
          </aside>
        </div>
      </main>
      {dialog && (
        <Modal
          wide={dialog === 'Visual preview' || dialog === 'Edit development prompt'}
          title={dialog}
          close={close}
        >
          {dialog === 'Approve version' ? (
            <>
              <p>
                Freeze {p.name} {version(record)} with the current brief, design, prompt and included
                files. Open items remain unresolved. Further edits stay private.
              </p>
              <p>
                {demo
                  ? 'This approval is temporary and cannot be shared. Sign in for saved releases.'
                  : 'You can download without inviting anyone.'}
              </p>
              {busy ? (
                <p role="status">{busy}</p>
              ) : (
                <Button disabled={p.tasks.some((t) => !t.title.trim())} onClick={approve}>
                  <Check />
                  Approve {version(record)}
                </Button>
              )}
            </>
          ) : dialog === 'Visual preview' && d ? (
            <Suspense fallback="Preparing preview…">
              <DesignPreview d={d} />
            </Suspense>
          ) : dialog === 'Edit development prompt' ? (
            <>
              <label>
                Implementation instructions
                <textarea
                  aria-label="Implementation instructions"
                  rows={6}
                  maxLength={8000}
                  value={text}
                  onChange={(e) => type(e.target.value)}
                />
              </label>
              <small>
                The approved facts and open questions stay attached. Edit a personal copy of the full
                prompt at handover.
              </small>
              <Button
                onClick={() => {
                  patch({ instruction: text })
                  close()
                }}
              >
                Save prompt
              </Button>
            </>
          ) : (
            <>
              <p>
                {dialog === 'Project overview'
                  ? 'Edit the summary here. Follow-ups and the client draft are managed separately.'
                  : 'Editing replaces this section in the export. Restore it to resume automatic updates.'}
              </p>
              <textarea
                aria-label="Client details"
                maxLength={60000}
                rows={12}
                value={text}
                onChange={(e) => type(e.target.value)}
              />
              <div className="row between">
                <Button
                  variant="outline"
                  onClick={() => {
                    const overrides = { ...review.overrides }
                    delete overrides[dialog]
                    patch({ overrides })
                    close()
                  }}
                >
                  Restore generated section
                </Button>
                <Button
                  disabled={!text.trim()}
                  onClick={() => {
                    patch({ overrides: { ...review.overrides, [dialog]: text } })
                    close()
                  }}
                >
                  Save details
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
