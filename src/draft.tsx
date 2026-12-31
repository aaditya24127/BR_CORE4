import { useState } from 'react'
import { FileDown } from 'lucide-react'
import { brief, type Project } from './model'
import { defaultReview } from './handover/document'
import { Button } from './ui'

export function editedProject(p: Project, text: string): Project {
  const current = brief(p)
  return {
    ...p,
    manual: text,
    base: p.manual !== null ? p.base : current.length <= 60000 ? current : null,
    review: { ...(p.review || defaultReview), includeManual: true },
  }
}

export function DraftPDF({
  p,
  text,
  structured = false,
}: {
  p: Project
  text: string
  structured?: boolean
}) {
  const [busy, wait] = useState(false)
  const [error, fail] = useState(false)
  async function exportPDF() {
    wait(true)
    fail(false)
    try {
      const { draftPDF } = await import('./handover/pdf')
      const generated = brief(p)
      const includeLatest =
        !structured && text !== generated && p.manual !== null && p.base !== generated
      const design = p.skipDesign ? undefined : p.design || p.approvedDesign
      const guide = design
        ? await import('./handover/bundle')
            .then(({ draftVisuals }) => draftVisuals(p))
            .catch(() => ({ theme: design.theme }))
        : undefined
      const blob = await draftPDF(p.name, text, includeLatest ? generated : '', guide)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = p.name.replace(/[^a-z0-9_-]+/gi, '-') + '-BriefReady-draft.pdf'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <Button variant="outline" disabled={busy || !text.trim()} onClick={exportPDF}>
        <FileDown />
        {busy ? 'Preparing PDF…' : 'Download draft PDF'}
      </Button>
      {error && <small role="alert">PDF export failed. Please try again.</small>}
    </>
  )
}

export function StudioDraft({ p, save }: { p: Project; save: (p: Project) => void }) {
  const [value, edit] = useState<string | null>(null)
  const text = value ?? p.manual ?? brief(p)
  return (
    <>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {value === null ? (
          <Button variant="outline" onClick={() => edit(text)}>
            Edit Brief
          </Button>
        ) : (
          <>
            <Button
              disabled={!text.trim() || text.length > 60000}
              onClick={() => {
                save(editedProject(p, text))
                edit(null)
              }}
            >
              Save brief
            </Button>
            <Button variant="outline" onClick={() => edit(null)}>
              Cancel
            </Button>
          </>
        )}
        <DraftPDF p={p} text={text} />
      </div>
      {p.manual !== null && p.base !== brief(p) && (
        <details>
          <summary>New decisions will follow your edited text in the PDF</summary>
          <pre>{brief(p)}</pre>
        </details>
      )}
      {value === null ? (
        <pre>{text}</pre>
      ) : (
        <textarea
          rows={16}
          aria-label="Editable brief"
          maxLength={60000}
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      )}
    </>
  )
}
