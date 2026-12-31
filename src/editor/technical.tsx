import { useState, useRef, useLayoutEffect } from 'react'
import { Check, CodeXml, Sparkles, ArrowRight, Search } from 'lucide-react'
import { Button } from '../ui'
import { useBR } from '../use-br'
import { projectContext, decodeChoice } from '../br'
import { modes, type Project } from '../model'
import { guidance } from '../language'
import { stageItems, conflicts } from '../planning'
import { levels, type Decision } from './schema'
import { Choose } from './controls'
import { plan, relevant } from './plan'
import { Deck } from '../deck'
import { useNavigate } from 'react-router-dom'
const explanations: Record<string, string> = {
  auth: 'A guest can use the site without creating an account.',
  roles: 'Think about who can see, change or remove information.',
  data: 'A backup is a spare copy. Decide how much recent work you could afford to lose.',
  privacy: 'Choose what you need to keep and when it can be deleted.',
  notify: 'Think about who needs a message when something changes.',
  performance: 'Choose what people should see first on a slow phone connection.',
  access: 'Consider someone using a small screen, a keyboard or a screen reader.',
  integrate: 'If your team already uses another tool, decide whether the site needs to talk to it.',
  deploy: 'Decide who will put the site online and fix problems later.',
  retry: 'Imagine the internet cuts out just after someone presses Send.',
  recovery: 'Choose how someone can get back into their account safely.',
  payments: 'Consider where shoppers will enter payment details.',
  charged: 'Imagine money left the bank but the customer cannot see their order.',
  stock: 'Two shoppers may try to buy the last item at the same time.',
  refund: 'Decide who checks a return before anyone gets money back.',
  fan: 'Decide whether one person can vote more than once.',
  slots: 'Two people may want the same appointment. Decide who gets it and what the other person sees.',
  search: 'Think about someone who does not know the exact name of an item.',
  reports: 'Decide what information would help you run the business.',
}
export default function TechnicalStudio({
  p,
  save,
  demo,
  finish,
}: {
  p: Project
  save: (p: Project) => void
  demo: boolean
  finish?: () => void
}) {
  const go = useNavigate()
  const [rate, setRate] = useState(''),
    [days, setDays] = useState(''),
    [currency, setCurrency] = useState('USD')
  const [topic, pick] = useState(() =>
      finish && p.technical
        ? relevant(p, p.technical.rows).find(([key]) =>
            ['Suggested', 'Revisit'].includes(p.technical?.rows[key]?.status || 'Suggested'),
          )?.[0] || 'auth'
        : 'auth',
    ),
    [query, filter] = useState('')
  const tech = plan(p, p.technical?.mode || p.mode, p.technical?.rows)
  const all = relevant(p, tech.rows)
  const [id, title, question, a, b, c, risk, check] = all.find((v) => v[0] === topic) || all[0]
  const row = tech.rows[id],
    answered = all.filter(([k]) => ['Approved', 'Rejected'].includes(tech.rows[k].status)).length
  const editor = useRef<HTMLElement>(null)
  const list = useRef<HTMLElement>(null)
  const context = projectContext(p)
  const scope = JSON.stringify([p.id, context, tech, all.map(([key]) => key)])
  const br = useBR(scope + '|' + id)
  const batch = useBR(scope)
  const [batchMessage, report] = useState('')
  const eligible = all.filter(
    ([key]) =>
      tech.rows[key].status === 'Suggested' &&
      tech.rows[key].origin === 'BR' &&
      !tech.rows[key].generatedBy,
  )
  async function generatePlan() {
    if (!eligible.length) {
      report('There are no open topics for BR.')
      return
    }
    report('')
    const topics = eligible.map(([, title, , x, y, z]) => ({
      title,
      options: [x, y, z] as [string, string, string],
    }))
    const response = await batch.run({ task: 'plan', demo, context, topics })
    if (!response) return
    const rows = { ...tech.rows }
    eligible.forEach(([key, , , , , , , criteria], i) => {
      rows[key] = {
        ...rows[key],
        answer: decodeChoice(response.options[i], topics[i].options),
        generatedBy: response.provider,
        criteria: rows[key].criteria || criteria,
      }
    })
    save({ ...p, skipTechnical: false, technical: plan(p, 'Let BR Decide', rows) })
    report(response.provider + ' · ' + eligible.length + ' suggestions ready for review.')
  }
  async function chooseBR() {
    const options = [a, b, c]
    const response = await br.run({
      task: 'pick',
      context,
      demo,
      options,
      multi: false,
      question,
      current: row.answer.slice(0, 300),
    })
    if (response)
      apply({
        answer: decodeChoice(response.options[0], options),
        status: 'Suggested',
        origin: 'BR',
        generatedBy: response.provider,
      })
  }
  const [notice, announce] = useState('')
  function visit(key: string) {
    br.clear()
    pick(key)
    simulate('')
    announce('')
  }
  useLayoutEffect(() => {
    const pane = editor.current,
      rail = list.current
    if (!pane || !rail) return
    pane.scrollTop = 0
    const active = rail.querySelector<HTMLElement>('button.on')
    if (active) {
      const top = active.getBoundingClientRect().top - rail.getBoundingClientRect().top
      if (top < 0) rail.scrollTop += top - 12
      else if (top + active.offsetHeight > rail.clientHeight)
        rail.scrollTop += top + active.offsetHeight - rail.clientHeight + 12
    }
  }, [id])
  function apply(patch: Partial<Decision>) {
    br.clear()
    batch.clear()
    const rows = {
      ...tech.rows,
      [id]: { ...row, ...patch, ...(patch.origin === 'Client' ? { generatedBy: undefined } : {}) },
    }
    const next = plan(p, tech.mode, rows)
    save({
      ...p,
      skipTechnical: false,
      ...(finish && !p.design ? { skipDesign: true } : {}),
      technical: next,
    })
    announce('')
    if (finish) {
      if (
        !patch.status ||
        !['Approved', 'Rejected', 'Deferred', 'Developer review'].includes(patch.status)
      )
        return
      const topics = relevant(p, next.rows)
      const index = topics.findIndex(([key]) => key === id)
      const nextTopic = [...topics.slice(index + 1), ...topics.slice(0, index)].find(([key]) =>
        ['Suggested', 'Revisit'].includes(next.rows[key]?.status),
      )
      if (nextTopic) visit(nextTopic[0])
      else finish()
      return
    }
    if (patch.status !== 'Approved') return
    const topics = relevant(p, next.rows)
    const index = topics.findIndex(([key]) => key === id)
    const remaining = [...topics.slice(index + 1), ...topics.slice(0, index)].find(
      ([key]) => !['Approved', 'Rejected'].includes(next.rows[key].status),
    )
    if (remaining) {
      filter('')
      visit(remaining[0])
      if (window.matchMedia('(max-width:880px)').matches)
        editor.current?.scrollIntoView({ block: 'start' })
      editor.current?.focus({ preventScroll: true })
    }
    announce(remaining ? title + ' approved' : 'All technical decisions resolved')
  }
  function setMode(mode: string) {
    if (mode === 'Let BR Decide') {
      void generatePlan()
      return
    }
    report('')
    save({ ...p, skipTechnical: false, technical: plan(p, mode, tech.rows) })
  }
  const scenario = ['charged', 'stock', 'retry', 'fan', 'slots', 'recovery', 'refund'].includes(id)
  const dependencies: Record<string, string> = {
    fan: 'Visitor identity, match schedule and vote storage',
    stock: 'Inventory locking and checkout',
    charged: 'Payment verification, order storage and retries',
    auth: 'Session expiry and user permissions',
    notify: 'Delivery channels and consent',
    slots: 'Availability and booking storage',
    refund: 'Payment provider and cancellation policy',
  }
  const guest =
    (tech.rows.auth?.answer.startsWith('Guest access') && tech.rows.auth.status === 'Approved') ||
    /no login/i.test(p.request)
  const conflict =
    guest &&
    ((tech.rows.fan?.status !== 'Rejected' && tech.rows.fan?.answer.includes('account')) ||
      /order history/i.test(p.request))
  const types = new Set(
    p.skipDesign ? [] : p.design?.pages.flatMap((page) => page.content.map((c) => c.type)),
  )
  const warnings = [
    ...conflicts({ ...p, technical: tech }).map((i) => i.message),
    guest && types.has('Login')
      ? 'A sign-in screen remains in a guest journey. Confirm whether accounts are optional.'
      : '',
    types.has('Checkout') && (!tech.rows.payments || tech.rows.payments.status === 'Rejected')
      ? 'Checkout is still visible. Decide whether it should request payment.'
      : '',
    types.has('Predictions') && !types.has('Schedule')
      ? 'Voting needs a closing time. Add a schedule or define the cutoff.'
      : '',
    types.has('Appointments') && tech.rows.slots?.status !== 'Approved'
      ? 'Booking has no approved rule for simultaneous requests.'
      : '',
    tech.rows.payments?.status === 'Approved' &&
    tech.rows.charged &&
    tech.rows.charged.status !== 'Approved'
      ? 'Payment is enabled. Order recovery is still unresolved.'
      : '',
    !p.skipDesign && p.design && JSON.stringify(p.design) !== JSON.stringify(p.approvedDesign)
      ? 'The latest page design is awaiting approval.'
      : '',
  ].filter(Boolean)
  const [scenarioValue, simulate] = useState('')
  const choice = [a, b, c].includes(scenarioValue) ? scenarioValue : row.answer === a ? b : a
  const simulated = relevant(p, { ...tech.rows, [id]: { ...row, answer: choice, status: 'Approved' } })
  const added = simulated.filter(([k]) => !all.some(([j]) => k === j)),
    removed = all.filter(([k]) => !simulated.some(([j]) => k === j))
  const impact: Record<string, string[]> = {
    fan: [
      'Requires a voter identity before saving a ballot.',
      'Consider rate limits for repeat votes.',
      'Define a lock time and update the existing ballot.',
    ],
    stock: [
      'Set a reservation expiry and release unpaid items.',
      'Recheck availability before confirming the order.',
      'Offer opt-in notifications for restocks.',
    ],
    charged: [
      'Use the payment identifier to prevent duplicate orders.',
      'Assign an owner and give the buyer a case reference.',
      'Tell the buyer how and when the refund will arrive.',
    ],
    payments: [
      'Test failed charges and checkout recovery.',
      'Confirm address and delivery refusal rules.',
      'Separate paid and unpaid orders in fulfilment.',
    ],
    auth: [
      'Avoid relying on cross-device history.',
      'Define recovery and session expiry.',
      'Handle provider outages and cancelled sign-in.',
    ],
  }
  const critical = stageItems({ ...p, technical: tech }).filter(
    (i) => i.priority === 'Critical' && i.approval !== 'Rejected',
  )
  const confirmed = critical.filter((i) => i.status === 'Confirmed').length
  const resolvedDesign =
    !p.skipDesign && !!p.design && JSON.stringify(p.design) === JSON.stringify(p.approvedDesign)
  const checks = all.length + critical.length + (p.skipDesign ? 1 : 2)
  const passed = answered + confirmed + Number(resolvedDesign) + Number(!conflict && !warnings.length)
  const diff =
    !p.skipDesign && p.approvedDesign && p.design
      ? p.design.pages.flatMap((page) =>
          page.content
            .filter(
              (c) =>
                !p.approvedDesign!.pages.some((a) =>
                  a.content.some((old) => old.props.id === c.props.id),
                ),
            )
            .map((c) => c.type),
        )
      : []
  const missing = all.filter(([key]) => !['Approved', 'Rejected'].includes(tech.rows[key].status))
  if (finish) {
    const at = all.findIndex(([key]) => key === id)
    const following = [...all.slice(at + 1), ...all.slice(0, at)].find(([key]) =>
      ['Suggested', 'Revisit'].includes(tech.rows[key].status),
    )
    return (
      <Deck
        identity={id}
        title={title}
        previous={all[at - 1]?.[1] || 'Design options'}
        next={following?.[1] || (p.skipDesign || !p.design ? 'Design essentials' : 'Your brief')}
        index={at + 1}
        total={all.length}
        back={() => (at ? visit(all[at - 1][0]) : go('#choose'))}
      >
        <div className="row between">
          <span className="tag">Technical decision</span>
          <small>{answered} resolved</small>
        </div>
        <h3>{question}</h3>
        <p className="br-hint">{guidance(p) === 'Simple' ? explanations[id] || risk : risk}</p>
        <div className="options tech-picks">
          {[a, b, c].map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="technical-answer"
                checked={row.answer === value}
                onChange={() => apply({ answer: value, origin: 'Client', status: 'Revisit' })}
              />
              {value}
            </label>
          ))}
        </div>
        <div className="row between">
          {tech.mode !== 'Manual' && (
            <button className="link" onClick={() => (br.loading ? br.clear() : void chooseBR())}>
              <Sparkles />
              {br.loading ? 'Cancel suggestion' : 'Let BR Select'}
            </button>
          )}
          <button className="link" onClick={() => apply({ status: 'Developer review' })}>
            Let developer decide <ArrowRight />
          </button>
        </div>
        {br.error && <small role="alert">{br.error}</small>}
        {row.origin === 'BR' && row.answer && (
          <small>BR suggested · {row.generatedBy || 'Built-in starting point'}</small>
        )}
        <details className="br-custom" open={!!row.answer && ![a, b, c].includes(row.answer)}>
          <summary>Custom answer and acceptance criteria</summary>
          <label>
            Your answer
            <textarea
              maxLength={1000}
              value={row.answer}
              onChange={(e) => apply({ answer: e.target.value, origin: 'Client', status: 'Revisit' })}
            />
          </label>
          <label>
            Acceptance criteria
            <textarea
              maxLength={1200}
              placeholder={check}
              value={row.criteria}
              onChange={(e) => apply({ criteria: e.target.value, status: 'Revisit' })}
            />
          </label>
        </details>
        <div className="row between">
          <button className="link" onClick={() => apply({ status: 'Deferred' })}>
            Skip
          </button>
          <button className="link" onClick={() => apply({ status: 'Rejected' })}>
            Reject
          </button>
          <Button
            disabled={!row.answer.trim() || br.loading}
            onClick={() => apply({ status: 'Approved' })}
          >
            Approve & continue <ArrowRight />
          </Button>
        </div>
      </Deck>
    )
  }
  return (
    <main className="technical-ed">
      <div className="row between">
        <div className="ed-tabs">
          {modes.map((s) => (
            <button key={s} className={tech.mode === s ? 'on' : ''} onClick={() => setMode(s)}>
              {s}
            </button>
          ))}
        </div>
        <strong>
          {answered} of {all.length} resolved
        </strong>
      </div>
      <div className="tech-layout">
        <aside className="panel" ref={list} aria-label="Technical topics">
          <h2 className="row">
            <CodeXml />
            Technical decisions
          </h2>
          <div className="row">
            <Search />
            <input
              type="search"
              placeholder="Find a topic"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          </div>
          {all
            .filter((v) => v.join(' ').toLowerCase().includes(query.toLowerCase()))
            .map(([key, label]) => (
              <button
                key={key}
                onClick={() => {
                  visit(key)
                }}
                className={key === id ? 'on' : ''}
              >
                {label}
                <small>
                  {tech.rows[key].answer || tech.rows[key].status !== 'Suggested'
                    ? tech.rows[key].status
                    : 'Open'}
                </small>
              </button>
            ))}
        </aside>
        <section
          className="panel stack tech-question"
          ref={editor}
          tabIndex={-1}
          aria-label="Current question"
        >
          <div className="row between">
            <span className="tag">{scenario ? 'Situation simulator' : 'Technical requirement'}</span>
            <small role="status" className="tech-notice">
              {notice}
            </small>
          </div>
          <h1>{title}</h1>
          <h3>{question}</h3>
          {guidance(p) === 'Simple' && explanations[id] && <p className="br-hint">{explanations[id]}</p>}
          {[a, b, c].map((s) => (
            <button
              key={s}
              className={'tech-answer ' + (row.answer === s ? 'on' : '')}
              onClick={() => apply({ answer: s, origin: 'Client', status: 'Revisit' })}
            >
              {s}
              {row.answer === s && <Check />}
            </button>
          ))}
          <p>{risk}</p>
          <label>
            {row.origin === 'BR' && row.answer
              ? (row.generatedBy ? 'BR · ' + row.generatedBy : 'Built-in starting point') +
                ' · review before approval'
              : 'Your answer'}
            <textarea
              maxLength={1000}
              value={row.answer}
              onChange={(e) => apply({ answer: e.target.value, origin: 'Client', status: 'Revisit' })}
            />
          </label>
          {tech.mode !== 'Manual' && (
            <>
              <button
                className="link"
                disabled={batch.loading || br.loading}
                onClick={() =>
                  void br.run({
                    task: 'answer',
                    demo,
                    context,
                    question,
                    current: row.answer.slice(0, 300),
                  })
                }
              >
                <Sparkles /> Suggest an alternative
              </button>
              {!row.answer && (
                <button
                  className="link"
                  disabled={batch.loading || br.loading}
                  onClick={() => void chooseBR()}
                >
                  Let BR Select · review suggestion
                </button>
              )}
              {br.loading && (
                <small role="status">
                  BR is reviewing {title}…{' '}
                  <button className="link" onClick={br.clear}>
                    Cancel
                  </button>
                </small>
              )}
              {br.error && <small role="status">{br.error}</small>}
              {br.result && (
                <div className="recommend" role="status">
                  <small>BR · {br.result.provider}</small>
                  <p>{br.result.options[0]}</p>
                  <button
                    className="link"
                    onClick={() =>
                      apply({
                        answer: br.result!.options[0],
                        origin: 'BR',
                        status: 'Suggested',
                        generatedBy: br.result!.provider,
                      })
                    }
                  >
                    Use suggestion
                  </button>
                </div>
              )}
            </>
          )}
          <Choose
            label="Feature priority"
            value={row.priority}
            opts={levels}
            set={(s) => apply({ priority: s as Decision['priority'], status: 'Revisit' })}
          />
          <label>
            Acceptance criteria
            <textarea
              value={row.criteria}
              maxLength={1200}
              onChange={(e) => apply({ criteria: e.target.value, status: 'Revisit' })}
            />
          </label>
          <div className="row tech-actions">
            <Button disabled={!row.answer.trim()} onClick={() => apply({ status: 'Approved' })}>
              Approve
            </Button>
            <Button variant="outline" onClick={() => apply({ status: 'Rejected' })}>
              Reject
            </Button>
            <Button variant="outline" onClick={() => apply({ status: 'Deferred' })}>
              Defer
            </Button>
            <Button variant="soft" onClick={() => apply({ status: 'Developer review' })}>
              Delegate
            </Button>
          </div>
        </section>
        <aside className="stack">
          <div className="panel stack">
            <h2>Project readiness</h2>
            <progress value={passed} max={checks} />
            <strong>{Math.round((passed / checks) * 100)}% of planning checks complete</strong>
            <small>
              {confirmed}/{critical.length} critical discovery answers · {answered}/{all.length}{' '}
              technical topics · design{' '}
              {p.skipDesign ? 'skipped' : resolvedDesign ? 'approved' : 'pending'} ·{' '}
              {conflict || warnings.length ? 'warnings to review' : 'no flagged issues'}. Each topic,
              answer, design approval and warning check counts once.
            </small>
            {diff.length > 0 && (
              <p className="recommend">
                Added since design approval — {Array.from(new Set(diff)).join(', ')}. Check for extra
                work before approval.
              </p>
            )}
            <p>{missing.length} decisions still require approval or exclusion.</p>
            {conflict && (
              <p className="error">
                Conflict — guest access and personal history or account-limited voting need an identity
                decision.
              </p>
            )}
            {warnings.map((w) => (
              <p className="recommend" key={w}>
                {w}
              </p>
            ))}
            <small>
              Technical totals count approved and rejected topics equally. Deferred, delegated and
              suggested answers stay open.
            </small>
            {missing.slice(0, 4).map(([key, label]) => (
              <button
                className="link"
                key={key}
                onClick={() => {
                  visit(key)
                }}
              >
                {label}
                <ArrowRight />
              </button>
            ))}
            <Button
              disabled={br.loading || !eligible.length}
              onClick={() => (batch.loading ? batch.clear() : setMode('Let BR Decide'))}
            >
              <Sparkles />
              {batch.loading ? 'Cancel generation' : 'Propose full plan'}
            </Button>
            <small role="status">
              {batch.loading
                ? 'BR is comparing your requirements with the open technical decisions…'
                : batch.error ||
                  batchMessage ||
                  'BR suggests options for open topics. Your decisions stay intact.'}
            </small>
          </div>
          <section className="panel stack">
            <h2>What if this changes?</h2>
            <Choose label="Try" value={choice} opts={[a, b, c]} set={simulate} />
            <p>{impact[id]?.[[a, b, c].indexOf(choice)] || risk}</p>
            {added.map(([, title]) => (
              <p key={title}>Adds a check for {title}.</p>
            ))}
            {removed.map(([, title]) => (
              <p key={title}>Removes the active check for {title}.</p>
            ))}
            <small>Simulation only. No answer changes until you choose it in the main panel.</small>
            <b>Dependencies</b>
            <p>{dependencies[id] || 'Recheck access, data handling and the affected screens.'}</p>
            <b>Test the journey</b>
            <p>
              {question} → {row.answer || 'Choose an outcome'} → {row.criteria || check}
            </p>
            <b>Risk to review</b>
            <p>{risk}</p>
            <details key={id + '-' + choice}>
              <summary>Estimate this change</summary>
              <p>
                Estimate for {choice}. Include time for dependencies, testing and review. Assumes one
                person working full days with no parallel tasks or external fees.
              </p>
              <Choose
                label="Currency"
                value={currency}
                opts={['USD', 'INR', 'EUR', 'GBP']}
                set={setCurrency}
              />
              <label>
                Estimated working days
                <input
                  type="number"
                  min="0"
                  step=".5"
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                />
              </label>
              <label>
                Daily rate
                <input type="number" min="0" value={rate} onChange={(e) => setRate(e.target.value)} />
              </label>
              {days && rate && +days >= 0 && +rate >= 0 && (
                <p>
                  Estimated cost {currency} {(+days * +rate).toLocaleString()} · {days} working days.
                  Based on your assumptions.
                </p>
              )}
            </details>
            <small>Advisory only. An unresolved decision stays open in the brief.</small>
          </section>
        </aside>
      </div>
    </main>
  )
}
