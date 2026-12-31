import { useState } from 'react'
import { ArrowUp, ArrowDown, Plus, Trash2, ListChecks } from 'lucide-react'
import { Button, CopyAction } from './ui'
import { uid, type Project } from './model'
import { addAgreed, checklist, kindOf, type Task } from './scope'

export function ChecklistEditor({
  p,
  onSave,
  cancel,
}: {
  p: Project
  onSave: (rows: Task[]) => void
  cancel: () => void
}) {
  const [rows, setRows] = useState(p.tasks)
  const [entry, type] = useState('')
  const linked = new Map(p.items.map((i) => [i.id, i]))
  const rebuilt = addAgreed(rows, p.items)
  const ready = rows.every((t) => t.title.trim())
  const change = (id: string, patch: Partial<Task>) =>
    setRows(rows.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  function move(index: number, delta: number) {
    const order = rows.slice()
    order.splice(index + delta, 0, ...order.splice(index, 1))
    setRows(order)
  }
  function list() {
    const tasks = rows.map((t) => ({ ...t, title: t.title.trim() }))
    if (entry.trim() && tasks.length < 200)
      tasks.push({ id: uid(), title: entry.trim(), link: '', done: false })
    return tasks
  }
  return (
    <>
      <div className="check-plan">
        <ListChecks />
        <div>
          <b>
            {rows.filter((t) => t.done).length} of {rows.length} complete
          </b>
          <small>
            Generated from confirmed details. Edit tasks without changing the client’s words.
          </small>
        </div>
      </div>
      <div className="check-lines">
        {rows.map((t, n) => {
          const source = linked.get(t.link)
          return (
            <div className="check-line" key={t.id}>
              <input
                type="checkbox"
                aria-label={'Complete task ' + (n + 1)}
                checked={t.done}
                onChange={() => change(t.id, { done: !t.done })}
              />
              <div>
                <input
                  value={t.title}
                  maxLength={2000}
                  aria-label={'Task ' + (n + 1)}
                  onChange={(e) => change(t.id, { title: e.target.value })}
                />
                <small title={source?.quote || source?.detail}>
                  {source
                    ? kindOf(source) +
                      ' · ' +
                      source.title +
                      (source.brSuggested ? ' · BR suggested, approved' : '')
                    : 'Added manually'}
                </small>
              </div>
              <div className="check-tools">
                <button
                  className="icon"
                  aria-label={'Move task ' + (n + 1) + ' up'}
                  disabled={n === 0}
                  onClick={() => move(n, -1)}
                >
                  <ArrowUp />
                </button>
                <button
                  className="icon"
                  aria-label={'Move task ' + (n + 1) + ' down'}
                  disabled={n === rows.length - 1}
                  onClick={() => move(n, 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  className="icon"
                  aria-label={'Remove task ' + (n + 1)}
                  onClick={() => setRows(rows.filter((a) => a.id !== t.id))}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {!rows.length && <p>Confirm a requirement or add your first task below.</p>}
      {rows.length < 200 && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            if (entry.trim()) {
              setRows(list())
              type('')
            }
          }}
        >
          <input
            aria-label="New task"
            placeholder="Add a task…"
            value={entry}
            onChange={(e) => type(e.target.value)}
            maxLength={2000}
          />
          <Button variant="outline" disabled={!entry.trim()}>
            <Plus /> Add task
          </Button>
        </form>
      )}
      {!ready && <small role="alert">Give each task a name or remove the empty row.</small>}
      {rebuilt.length > rows.length && (
        <button className="link" onClick={() => setRows(rebuilt)}>
          Restore {rebuilt.length - rows.length} missing confirmed{' '}
          {rebuilt.length - rows.length === 1 ? 'task' : 'tasks'}
        </button>
      )}
      <div className="row between check-end">
        <button className="link" onClick={cancel}>
          Cancel
        </button>
        <CopyAction value={ready ? checklist({ ...p, tasks: list() }) : ''} label="Copy current list" />
        <Button disabled={!ready} onClick={() => onSave(list())}>
          Save checklist
        </Button>
      </div>
    </>
  )
}
