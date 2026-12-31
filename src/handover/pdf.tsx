import { Document, Font, Page, View, Text, Image, StyleSheet, Svg, Path, pdf } from '@react-pdf/renderer'
import normal from '@fontsource/inter/files/inter-latin-400-normal.woff?url'
import bold from '@fontsource/inter/files/inter-latin-700-normal.woff?url'
import type { Tokens } from '../editor/schema'
import { fields, version, type Snapshot } from './contract'
export type Plate = { title: string; src: string; width: number; height: number; note?: string }
Font.register({
  family: 'BR Inter',
  fonts: [
    { src: normal, fontWeight: 400 },
    { src: bold, fontWeight: 700 },
  ],
})
Font.registerHyphenationCallback((word) => [word])
const ink = '#151936',
  navy = '#2f2764',
  accent = '#5932d2',
  rule = '#e3e1f2',
  green = '#116957'
const st = StyleSheet.create({
  // Keep line height on individual text styles. An inherited multiplier compounds
  // across re-layouts of fixed elements on long documents.
  page: {
    paddingTop: 72,
    paddingBottom: 60,
    paddingHorizontal: 42,
    fontFamily: 'BR Inter',
    fontSize: 10,
    color: ink,
  },
  head: {
    position: 'absolute',
    left: 42,
    right: 42,
    top: 24,
    borderBottomWidth: 1,
    borderColor: rule,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: 9.5,
    fontWeight: 700,
    color: navy,
  },
  foot: {
    position: 'absolute',
    left: 42,
    right: 42,
    bottom: 24,
    borderTopWidth: 0.8,
    borderColor: rule,
    paddingTop: 9,
    fontSize: 8.5,
    color: '#606580',
  },
  title: { fontSize: 24, fontWeight: 700, lineHeight: 1.2, marginBottom: 9 },
  small: { fontSize: 8.6, color: accent, fontWeight: 700, marginBottom: 6, letterSpacing: 1.25 },
  label: { fontSize: 12.5, fontWeight: 700, color: navy, marginBottom: 6, marginTop: 10 },
  copy: { fontSize: 10.25, lineHeight: 1.42, color: '#29344e', marginBottom: 5 },
  specification: { fontSize: 10, lineHeight: 1.35, marginBottom: 2.5, color: '#29344e' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 7 },
  sectionName: { fontSize: 12.4, fontWeight: 700, color: ink },
  line: { flexGrow: 1, marginLeft: 10, height: 0.7, backgroundColor: rule },
  source: {
    backgroundColor: '#f6f4ff',
    borderLeftWidth: 2.4,
    borderColor: accent,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 2,
  },
  task: {
    borderWidth: 0.65,
    borderRadius: 7,
    paddingLeft: 36,
    paddingRight: 12,
  },
  box: {
    position: 'absolute',
    left: 11.5,
    width: 13,
    height: 13,
    borderWidth: 1.2,
    borderRadius: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskText: { fontSize: 10.4, lineHeight: 1.44, color: ink },
})
function Letterhead({ label, meta }: { label: string; meta: string }) {
  return (
    <View style={st.head} fixed>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Svg width={17} height={17} viewBox="0 0 20 20">
          <Path
            d="M1 5 L10 1 L19 5 L10 9 Z M1 10 L10 14 L19 10 M1 15 L10 19 L19 15"
            stroke={accent}
            strokeWidth={1.8}
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
        <Text style={{ marginLeft: 7, color: ink }}>{label}</Text>
      </View>
      <Text style={{ color: accent }}>{meta}</Text>
    </View>
  )
}
function Footer({ label }: { label: string }) {
  return (
    <View
      fixed
      style={st.foot}
      render={({ pageNumber, totalPages }: { pageNumber: number; totalPages?: number }) => (
        <Text style={{ textAlign: 'right' }}>
          {label + '    /    ' + pageNumber + (totalPages ? ' of ' + totalPages : '')}
        </Text>
      )}
    />
  )
}
function Header({ s }: { s: Snapshot }) {
  return (
    <>
      <Letterhead
        label="BriefReady / Developer Handover"
        meta={version(s) + ' • ' + new Date(s.date).toISOString().slice(0, 10)}
      />
      <Footer label={'Approval ' + s.id} />
    </>
  )
}
function safe(s: string) {
  return s.replace(/[→]/g, '->').replace(/[^\s]{51,}/g, (w) => w.match(/.{1,48}/g)?.join('\u200b') || w)
}
type Guide = { theme: Tokens; sample?: string; preview?: string }
function VisualGuide({ guide }: { guide: Guide }) {
  const t = guide.theme
  return (
    <View
      wrap={false}
      style={{
        borderWidth: 1,
        borderColor: '#dfdcf5',
        borderRadius: 10,
        padding: 13,
        marginTop: 5,
        marginBottom: 12,
      }}
    >
      <Text style={st.small}>DESIGN SELECTION</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {guide.preview ? (
          <Image
            src={guide.preview}
            style={{ width: 239, height: 135, objectFit: 'contain', borderRadius: 5, marginRight: 16 }}
          />
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, color: ink, fontWeight: 700, marginBottom: 6 }}>
            {safe(t.theme)}
          </Text>
          <Text style={st.copy}>Headings · {safe(t.heading)}</Text>
          <Text style={st.copy}>Body · {safe(t.body)}</Text>
          <Text style={st.copy}>Buttons · {safe(t.button)}</Text>
          {guide.sample ? (
            <Image
              src={guide.sample}
              style={{ width: 223, height: 36, objectFit: 'contain', marginTop: 4 }}
            />
          ) : (
            <Text style={{ color: '#625b78', fontSize: 8 }}>
              Image unavailable. See the settings below.
            </Text>
          )}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 11 }}>
        {[t.primary, t.secondary, t.accent, t.background, t.ink].map((c, i) => (
          <View key={i} style={{ width: 91 }}>
            <View
              style={{
                height: 19,
                backgroundColor: c,
                borderRadius: 4,
                borderWidth: 0.6,
                borderColor: '#ddddec',
              }}
            />
            <Text style={{ fontSize: 8, marginTop: 4, color: '#42435c' }}>
              {['Primary', 'Secondary', 'Accent', 'Paper', 'Text'][i]} {c.toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}
const componentLine = /^(.{1,160} \/ .{1,35} #\d+) [—·] (.*)$/
const taskMarker = /^\s*\[([ xX])\]\s+(.*)$/
function ChecklistRow({ done, text, padding }: { done: boolean; text: string; padding: number }) {
  // Keep normal tasks on a single page. Very long, hand-edited tasks can continue over a page break.
  return (
    <View
      wrap={text.length > 650}
      style={{
        ...st.task,
        paddingVertical: padding,
        marginBottom: padding * 0.65,
        backgroundColor: done ? '#f0faf6' : '#fafaff',
        borderColor: done ? '#cce7dd' : '#e2dff4',
      }}
    >
      <View
        style={{
          ...st.box,
          top: padding + 0.7,
          borderColor: done ? green : '#9185c7',
          backgroundColor: done ? green : '#fff',
        }}
      >
        {done && (
          <Svg width={10} height={10} viewBox="0 0 12 12">
            <Path
              d="M2 6 L4.8 8.8 L10 3.2"
              stroke="#ffffff"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        )}
      </View>
      <Text orphans={2} widows={2} style={{ ...st.taskText, color: done ? green : ink }}>
        {safe(text)}
      </Text>
    </View>
  )
}

const draftHeading =
  /^(?:Original request|Confirmed scope|Still to confirm|Features|Constraints|Dates|Responsibilities|Context|Checklist|Planning progress|Confirmed|Unclear|Missing|Open questions|Decisions|Deliverables|BR suggestions · pending approval|Design — (?:Client approved|Draft · pending approval)|Design confirmation|Technical decisions)$/
const numberedHeadings = new Set(fields.map((field, i) => i + 1 + '. ' + field))
const major =
  /^(?:Confirmed scope|Checklist|Unclear|Missing|Still to confirm|Open questions|Decisions|BR suggestions · pending approval|Design confirmation|Technical decisions)$/

type Block = { heading: string; lines: string[] }
function draftBlocks(text: string, hasTitle: boolean) {
  const blocks: Block[] = []
  for (const line of text.split(/\r?\n/).slice(hasTitle ? 1 : 0)) {
    if (draftHeading.test(line) || numberedHeadings.has(line)) blocks.push({ heading: line, lines: [] })
    else {
      if (!blocks.length) blocks.push({ heading: '', lines: [] })
      blocks[blocks.length - 1].lines.push(line)
    }
  }
  return blocks
}

function Section({ heading, lines }: Block) {
  const numbered = /^\d+\.? /.test(heading)
  const source = /^(?:\d+\.? )?Original (?:project )?request$/.test(heading)
  const checklist = /^(?:\d+\.? )?(?:Deliverables checklist|Checklist)$/.test(heading)
  const content = lines.slice()
  while (content.length && !content[content.length - 1].trim()) content.pop()
  // Compact sections move as one unit. Longer sections flow by row, with the heading
  // attached to the opening lines. Estimate conservatively for wrapped text.
  const height = content.reduce(
    (total, line) => total + (taskMarker.test(line) ? 40 : 22) + Math.floor(line.length / 65) * 16,
    0,
  )
  const whole = height <= (checklist ? 550 : 200)
  const tone = heading === 'Unclear' ? '#985211' : heading === 'Missing' ? '#a33554' : accent
  const title = major.test(heading) || checklist || numbered
  // The handover also repeats the checklist inside the development prompt.
  const rowPadding = !numbered ? 8.5 : checklist ? 6 : 4
  const details = content.map((line, i) => (
    <Detail key={i} line={line} literal={source} compact={numbered} rowPadding={rowPadding} />
  ))
  return (
    <View wrap={!whole}>
      {!!heading && (
        <View
          wrap={false}
          minPresenceAhead={checklist ? 85 : 40}
          style={numbered ? { ...st.sectionHeading, marginTop: 9, marginBottom: 5 } : st.sectionHeading}
        >
          {title && (
            <View
              style={{ width: 3.2, height: 13, borderRadius: 2, backgroundColor: tone, marginRight: 7 }}
            />
          )}
          <Text style={{ ...st.sectionName, color: title ? ink : navy, fontSize: title ? 12.7 : 11.4 }}>
            {heading}
          </Text>
          {title && <View style={st.line} />}
        </View>
      )}
      {source ? <View style={st.source}>{details}</View> : details}
    </View>
  )
}

function Detail({
  line,
  literal,
  compact,
  rowPadding,
}: {
  line: string
  literal: boolean
  compact: boolean
  rowPadding: number
}) {
  const copy = compact ? st.specification : st.copy
  if (literal)
    return (
      <Text orphans={2} widows={2} style={{ ...copy, marginBottom: 1 }}>
        {safe(line)}
      </Text>
    )
  const task = line.match(taskMarker)
  if (task) return <ChecklistRow done={task[1] !== ' '} text={task[2]} padding={rowPadding} />
  const question = line.match(/^(\d+\.) (\[(Critical|Important|Optional)\]) (.+)$/)
  if (question) {
    const color =
      question[3] === 'Critical' ? '#92304c' : question[3] === 'Important' ? accent : '#506079'
    return (
      <Text style={{ ...st.copy, marginBottom: 7 }} orphans={2} widows={2}>
        <Text style={{ color: ink, fontWeight: 700 }}>{question[1] + ' '}</Text>
        <Text style={{ color, fontWeight: 700 }}>{question[2] + ' '}</Text>
        {safe(question[4])}
      </Text>
    )
  }
  const bullet = line.match(/^• (.+)$/)
  if (bullet) {
    const split = bullet[1].indexOf(' — ')
    const bold = split >= 0 && split < 64
    return (
      <View style={{ paddingLeft: 12 }} wrap={line.length > 450}>
        <Text style={{ position: 'absolute', top: 0, left: 1, color: accent, fontSize: 11 }}>•</Text>
        <Text style={st.copy} orphans={2} widows={2}>
          {bold && (
            <Text style={{ color: ink, fontWeight: 700 }}>{safe(bullet[1].slice(0, split))}</Text>
          )}
          {safe(bold ? bullet[1].slice(split) : bullet[1])}
        </Text>
      </View>
    )
  }
  if (!line.trim()) return <View style={{ height: 3 }} />
  if (line.startsWith('   Acceptance check: '))
    return (
      <Text style={{ fontSize: 9, color: '#555e75', marginLeft: 10, marginBottom: 6 }}>
        {safe(line.trim())}
      </Text>
    )
  const part = line.match(componentLine)
  if (part)
    return (
      <View
        wrap={line.length > 680}
        style={{ backgroundColor: '#f6f7fc', padding: 9, borderRadius: 5, marginBottom: 6 }}
      >
        <Text minPresenceAhead={26} style={{ fontWeight: 700, color: navy, marginBottom: 4 }}>
          {safe(part[1])}
        </Text>
        <Text style={{ fontSize: 9.2, color: '#303c54', lineHeight: 1.45 }}>{safe(part[2])}</Text>
      </View>
    )
  const marked = /BR suggested|Rejected|Skipped by client|Approved by client|Client approved/i.test(line)
  const colour = /Rejected|Skipped/.test(line)
    ? '#985022'
    : /BR suggested/.test(line)
      ? accent
      : '#076451'
  if (
    fields.some((f) => f === line) ||
    line === 'Question details' ||
    line === 'Suggested implementation approach'
  )
    return (
      <Text
        minPresenceAhead={line === 'Deliverables checklist' ? 85 : 26}
        style={{ ...copy, marginTop: 5, color: navy, fontWeight: 700 }}
      >
        {safe(line)}
      </Text>
    )
  return (
    <Text
      style={
        marked
          ? { ...copy, color: colour, borderLeftWidth: 2, borderColor: colour, paddingLeft: 6 }
          : copy
      }
      minPresenceAhead={
        /\[(?:Open|Skipped|Approved|Deferred|Revisit|Suggested|Developer review) · /.test(line) ? 18 : 0
      }
      orphans={2}
      widows={2}
    >
      {safe(line)}
    </Text>
  )
}
export async function draftPDF(name: string, text: string, latest: string, guide?: Guide) {
  const titleOf = (body: string) =>
    ['Original request', 'Confirmed scope'].includes(body.split(/\r?\n/)[1])
      ? body.split(/\r?\n/)[0]
      : ''
  return pdf(
    <Document title={name + ' · BriefReady draft'}>
      {[text, latest].filter(Boolean).map((body, i) => (
        <Page size="A4" key={i} style={st.page}>
          <Letterhead
            label="BriefReady / Project brief"
            meta={'Draft • ' + new Date().toISOString().slice(0, 10)}
          />
          <Footer label="Draft for review" />
          <Text style={st.small}>
            {i ? 'CURRENT DECISIONS / UPDATED RECORD' : 'PROJECT REQUIREMENTS'}
          </Text>
          <Text style={st.title}>{safe(titleOf(body) || name)}</Text>
          {latest && !i ? (
            <Text style={st.copy}>This edited draft is followed by the latest project decisions.</Text>
          ) : null}
          {guide && !i ? <VisualGuide guide={guide} /> : null}
          {draftBlocks(body, !!titleOf(body)).map((block, j) => (
            <Section key={j} {...block} />
          ))}
        </Page>
      ))}
    </Document>,
  ).toBlob()
}

export async function makePDF(s: Snapshot, pages: Plate[], assets: Plate[], guide?: Guide) {
  const panels = [
    { name: 'Project & scope', a: 0, b: 12 },
    { name: 'Visual specifications', a: 12, b: 20 },
    { name: 'Behaviour & delivery', a: 20, b: 35 },
    { name: 'Development instructions', a: 35, b: 37 },
  ]
  return pdf(
    <Document title={s.name + ' · ' + version(s)} author={s.author}>
      {panels.map(({ name, a, b }, n) => (
        <Page size="A4" key={name} style={st.page}>
          <Header s={s} />
          <Text style={st.small}>{'0' + (n + 1) + '   /   ' + name.toUpperCase()}</Text>
          <Text style={st.title}>{n === 0 ? safe(s.name) : name}</Text>
          {n === 0 && (
            <View style={{ padding: 14, backgroundColor: '#f3f0ff', borderRadius: 8, marginBottom: 8 }}>
              <Text style={{ fontWeight: 700, color: accent }}>
                Approved by {s.author} • {s.category}
              </Text>
              <Text style={{ fontSize: 9, marginTop: 3 }}>
                Open questions and suggestions still need confirmation. Sample website content is
                illustrative.
              </Text>
            </View>
          )}
          {n === 1 && guide ? <VisualGuide guide={guide} /> : null}
          {s.sections.slice(a, b).map((item, i) => (
            <Section
              key={item.heading}
              heading={String(a + i + 1).padStart(2, '0') + ' ' + item.heading}
              lines={item.body.split('\n')}
            />
          ))}
        </Page>
      ))}
      {[...pages, ...assets].map(({ title, src, width, height, note }, i) => {
        const ratio = Math.min(510 / width, 603 / height)
        return (
          <Page key={i} style={st.page} size="A4">
            <Header s={s} />
            <Text style={st.small}>{i < pages.length ? 'APPROVED PAGE PREVIEW' : 'APPROVED ASSET'}</Text>
            <Text style={{ ...st.label, marginTop: 2 }}>{safe(title)}</Text>
            <Image
              src={src}
              style={{
                width: ratio * width,
                height: ratio * height,
                alignSelf: 'center',
                objectFit: 'contain',
              }}
            />
            {note && <Text style={{ ...st.copy, marginTop: 9 }}>{safe(note)}</Text>}
          </Page>
        )
      })}
    </Document>,
  ).toBlob()
}
