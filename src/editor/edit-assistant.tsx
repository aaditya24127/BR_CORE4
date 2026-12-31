import { useState } from 'react'
import { RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '../ui'
import { useBR } from '../use-br'
import { exclusions, projectContext } from '../br'
import { Canvas } from './canvas'
import { contentOf, updateContent } from './elements'
import { editPlan, copyPart, protectedRequest, editTarget } from './edits'
import { layout, type Block, type Design, type Kind } from './schema'
import type { Project } from '../model'
type Preview = ReturnType<typeof editPlan>
export default function EditAssistant({
  project,
  design: d,
  part,
  b,
  pi,
  demo,
  commit,
  close,
}: {
  project: Project
  design: Design
  part: string
  b?: Block
  pi: number
  demo: boolean
  commit: (v: Design) => void
  close: () => void
}) {
  const [cmd, write] = useState(''),
    [proposal, propose] = useState<Preview>()
  const [copies, setCopies] = useState<string[]>([])
  const page = d.pages[pi],
    br = useBR(JSON.stringify([cmd, part, b?.props.id, page.id, d.theme]))
  if (!b) return <p>Select a section first.</p>
  const context = projectContext(project)
  const deny = exclusions(context)
  const forbidden: Kind[] = []
  if (deny.guest) forbidden.push('Login', 'Registration')
  if (deny.sales) forbidden.push('Cart', 'Checkout')
  if (deny.payments) forbidden.push('Checkout')
  if (deny.newsletter) forbidden.push('Newsletter')
  const plan = (s: string) => editPlan(s, b, d, part, forbidden)
  const target = editTarget(cmd, b, page.content)
  const field = copyPart(cmd, target === b ? part : 'title')
  function previewCopy(text: string) {
    if (!target) return
    const next = {
      ...d,
      pages: d.pages.map((p) =>
        p !== page
          ? p
          : {
              ...p,
              content: p.content.map((c) =>
                c !== target
                  ? c
                  : { ...c, props: { ...c.props, ...updateContent(c.props, field, text) } },
              ),
            },
      ),
    }
    if (layout.safeParse(next).success)
      propose({ design: next, changes: [target.type + ' · ' + field + ' → ' + text], missed: [] })
  }
  async function preview(ai = false) {
    if (!b || !cmd.trim() || br.loading) return
    br.clear()
    propose(undefined)
    setCopies([])
    const parsed = plan(cmd)
    const rewrite =
      /\b(?:rewrite|reword|shorten|suggest|draft|write|polish|rephrase|simplify|friendlier|catchier)\b/i.test(
        cmd,
      ) && !/\b(?:to say|to read)\b/i.test(cmd)
    if (!ai && !rewrite && parsed.changes.length) {
      propose(parsed)
      return
    }
    if (protectedRequest(cmd)) {
      propose(parsed)
      return
    }
    if (rewrite && target) {
      const data = await br.run({
        context,
        task: 'copy',
        demo,
        exampleSite: demo,
        page: page.name,
        section: target.type,
        field,
        brand: (page.content.find((c) => c.type === 'Header')?.props.title || project.name).slice(
          0,
          100,
        ),
        style: (d.template + ' · ' + d.theme.theme).slice(0, 140),
        nearby: [target.props.title, target.props.body, target.props.label].join(' · ').slice(0, 500),
        current: contentOf(target.props, field).slice(0, 350),
        direction: cmd.slice(0, 250),
        avoid: copies.map((s) => s.slice(0, 160)),
      })
      if (data) {
        setCopies(data.options)
        previewCopy(data.options[0])
      }
      return
    }
    const data = await br.run({
      context,
      demo,
      task: 'edit',
      instruction: cmd,
      selected: b.type + ' · ' + part,
      theme: d.theme.theme,
      sections: page.content.map((c) => c.type),
    })
    if (data)
      propose(
        data.options[0] === 'No change'
          ? { design: d, changes: [], missed: [cmd] }
          : plan(data.options.join('; ')),
      )
  }
  const ready = proposal && JSON.stringify(proposal.design) !== JSON.stringify(d)
  return (
    <>
      <small>
        {page.name} · {b.type} · {part} · Preview first, then accept or undo.
      </small>
      <input
        aria-label="Describe a change"
        maxLength={500}
        value={cmd}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void preview()
        }}
        onChange={(e) => {
          write(e.target.value)
          propose(undefined)
          setCopies([])
        }}
        placeholder="Describe a change…"
      />
      <div className="br-actions">
        {[
          'Make the header floating',
          'Add a gallery before the footer',
          'Rewrite the hero title',
          'Make the buttons rounded',
        ].map((v) => (
          <button
            key={v}
            onClick={() => {
              write(v)
              propose(undefined)
              setCopies([])
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="row">
        <Button disabled={!cmd.trim() || br.loading} onClick={() => void preview()}>
          <RefreshCw />
          Preview change
        </Button>
        <Button
          variant="outline"
          disabled={!cmd.trim() || br.loading || protectedRequest(cmd)}
          onClick={() => void preview(true)}
        >
          <Sparkles />
          Interpret with BR
        </Button>
      </div>
      {br.loading && <p role="status">BR is reviewing the current page and project requirements…</p>}
      {br.error && <p role="alert">{br.error}</p>}
      {br.result && <small>{br.result.provider} · Review these suggestions before accepting.</small>}
      {copies.length > 0 && (
        <div className="br-actions">
          {copies.map((text) => (
            <button key={text} onClick={() => previewCopy(text)}>
              {text}
            </button>
          ))}
        </div>
      )}
      {proposal && (
        <>
          {proposal.missed.length > 0 && (
            <p role="status">
              Couldn’t safely apply “{proposal.missed.join('”, “')}”. Check the section name and project
              exclusions, or rephrase.
            </p>
          )}
          {!ready && !proposal.missed.length && <p>This already matches the current design.</p>}
          {ready && (
            <>
              <ul className="br-changes">
                {proposal.changes.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
              <div className="edit-preview">
                <Canvas
                  preview
                  d={proposal.design}
                  page={proposal.design.pages[pi]}
                  go={() => {}}
                  select={() => {}}
                  selected={0}
                  reorder={() => {}}
                />
              </div>
              <div className="row">
                <Button
                  onClick={() => {
                    commit(proposal.design)
                    close()
                  }}
                >
                  {proposal.missed.length ? 'Accept listed changes' : 'Accept change'}
                </Button>
                <Button variant="outline" onClick={close}>
                  Reject
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}
