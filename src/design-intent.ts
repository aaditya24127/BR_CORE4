import type { Design } from './editor/schema.ts'
import type { Project } from './model.ts'
export const uiPrompts = [
  {
    key: 'visuals',
    label: 'Images and models',
    question: 'How should products and illustrations appear?',
    options: [
      ['Still images', 'photo'],
      ['Interactive 3D', 'cube'],
      ['A mix of both', 'mix'],
    ],
  },
  {
    key: 'motion',
    label: 'Motion',
    question: 'How much movement would you like?',
    options: [
      ['No animation', 'still'],
      ['Gentle fades', 'fade'],
      ['Sliding elements', 'slide'],
    ],
  },
  {
    key: 'priority',
    label: 'Page layout',
    question: 'Which layout feels right for your visitors?',
    options: [
      ['Spacious and simple', 'space'],
      ['Image-led', 'feature'],
      ['Compact grid', 'grid-sample'],
    ],
  },
] as const
export function uiNotes(p: Project) {
  if ((!p.skipDesign && p.design) || !p.uiPreferences) return []
  return uiPrompts.map((q) => q.label + ' — ' + (p.uiPreferences?.[q.key] || 'To be confirmed'))
}

export function designQuestions(d: Design) {
  const blocks = d.pages.flatMap((a) => a.content)
  const types = new Set(blocks.map((a) => a.type))
  const used = new Set(blocks.flatMap((b) => [b.props.image, ...b.props.media]))
  const hasScene = d.assets.some((a) => a.scene && used.has('upload:' + a.id))
  const questions = [
    {
      key: 'fidelity',
      label: 'Design fidelity',
      title: 'How closely should the finished site follow your ' + d.theme.theme + ' design?',
      options: [
        'Match the design exactly',
        'Use it as a reference',
        'Keep the layout, refine the styling',
      ],
    },
    {
      key: 'models',
      label: 'Images and models',
      title: hasScene
        ? 'How should the 3D scenes in this design behave?'
        : 'How should images and product models appear?',
      options: ['Static images', 'Interactive 3D', 'A mix of static and 3D'],
    },
    {
      key: 'responsive',
      label: 'Mobile layout',
      title: 'How should the layout adapt on smaller screens?',
      options: [
        'Follow the mobile preview',
        'Stack content, keep the reading order',
        'Design a separate mobile layout',
      ],
    },
    {
      key: 'motion',
      label: 'Motion',
      title: 'How much motion should visitors see?',
      options: [
        'No animation',
        'Subtle transitions',
        'Use the selected effects with reduced motion support',
      ],
    },
  ]
  if (types.has('Header'))
    questions.push({
      key: 'nav',
      label: 'Navigation',
      title: 'How should navigation behave as visitors scroll?',
      options: [
        'Stay at the top of the page',
        'Stay visible while scrolling',
        'Hide on scroll and return on scroll up',
      ],
    })
  if (blocks.some((b) => /form|newsletter|checkout|booking|login/i.test(b.type)))
    questions.push({
      key: 'feedback',
      label: 'Form feedback',
      title: 'What should visitors see after submitting a form?',
      options: ['Inline confirmation', 'A confirmation page', 'A success dialog'],
    })
  questions.push({
    key: 'copy',
    label: 'Content',
    title: 'Are the words and images in the preview ready to use?',
    options: [
      'Use the current copy and images',
      'Replace the placeholders before launch',
      'Review each page with me',
    ],
  })
  return questions
}
export function designAnswers(p: Project) {
  if (!p.design) return []
  const state = p.designQA
  return [
    'Design confirmation — ' + (state?.confirmed ? 'Confirmed' : 'Pending review'),
    ...designQuestions(p.design).map(
      (q) =>
        q.label +
        ' — ' +
        (state?.answers[q.key] || 'Open') +
        (state?.answers[q.key] && !state.confirmed ? ' (pending review)' : ''),
    ),
  ]
}
