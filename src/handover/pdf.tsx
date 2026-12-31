import { Document, Font, Page, View, Text, Image, StyleSheet, pdf } from '@react-pdf/renderer'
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
const ink = '#101933',
  navy = '#332577',
  accent = '#5d38d7'
const st = StyleSheet.create({
  // Keep line height on individual text styles. An inherited multiplier compounds
  // across re-layouts of fixed elements on long documents.
  page: {
    paddingTop: 70,
    paddingBottom: 58,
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
    borderColor: '#dce6eb',
    paddingBottom: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 10,
    fontWeight: 700,
    color: navy,
  },
  foot: { position: 'absolute', left: 42, right: 42, top: 807, fontSize: 9, color: '#4d3c99' },
  title: { fontSize: 24, fontWeight: 700, lineHeight: 1.24, marginBottom: 10 },
  small: { fontSize: 9, color: accent, fontWeight: 700, marginBottom: 6, letterSpacing: 1.2 },
  label: { fontSize: 12, fontWeight: 700, color: navy, marginBottom: 4, marginTop: 10 },
  copy: { color: '#2b3950', marginBottom: 4 },
})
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
      <View style={st.head} fixed>
        <Text>BriefReady / Developer Handover</Text>
        <Text>
          {version(s)} • {new Date(s.date).toISOString().slice(0, 10)}
        </Text>
      </View>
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
function Detail({ line }: { line: string }) {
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
      <Text minPresenceAhead={22} style={{ ...st.copy, marginTop: 5, color: navy, fontWeight: 700 }}>
        {safe(line)}
      </Text>
    )
  return (
    <Text
      style={
        marked
          ? { ...st.copy, color: colour, borderLeftWidth: 2, borderColor: colour, paddingLeft: 6 }
          : st.copy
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
  const heading =
    /^(?:Original request|Confirmed scope|Still to confirm|Features|Constraints|Dates|Responsibilities|Context|Checklist|Planning progress|Confirmed|Unclear|Missing|Open questions|Decisions|Deliverables|BR suggestions · pending approval|Design — (?:Client approved|Draft · pending approval)|Design confirmation|Technical decisions)$/
  const titleOf = (body: string) =>
    ['Original request', 'Confirmed scope'].includes(body.split(/\r?\n/)[1])
      ? body.split(/\r?\n/)[0]
      : ''
  return pdf(
    <Document title={name + ' · BriefReady draft'}>
      {[text, latest].filter(Boolean).map((body, i) => (
        <Page size="A4" key={i} style={st.page}>
          <View style={st.head} fixed>
            <Text style={{ color: '#5934d9' }}>BriefReady / Project brief</Text>
            <Text>Draft • {new Date().toISOString().slice(0, 10)}</Text>
          </View>
          <Footer label="Draft for review" />
          <Text style={st.small}>
            {i ? 'CURRENT DECISIONS / UPDATED RECORD' : 'PROJECT REQUIREMENTS'}
          </Text>
          <Text style={st.title}>{safe(titleOf(body) || name)}</Text>
          {latest && !i ? (
            <Text style={st.copy}>This edited draft is followed by the latest project decisions.</Text>
          ) : null}
          {guide && !i ? <VisualGuide guide={guide} /> : null}
          {body
            .split(/\r?\n/)
            .slice(titleOf(body) ? 1 : 0)
            .map((line, j) =>
              !line.trim() ? (
                <View key={j} style={{ height: 4 }} />
              ) : heading.test(line) || fields.some((f, k) => line === k + 1 + '. ' + f) ? (
                <Text key={j} minPresenceAhead={26} style={st.label}>
                  {safe(line)}
                </Text>
              ) : (
                <Detail line={line} key={j} />
              ),
            )}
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
            <View key={item.heading}>
              <Text minPresenceAhead={28} style={st.label}>
                {String(a + i + 1).padStart(2, '0')} {item.heading}
              </Text>
              {item.body.split('\n').map((line, index) => (
                <Detail key={index} line={line} />
              ))}
            </View>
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
