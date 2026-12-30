import {
  ArrowRight,
  CirclePlay,
  Pause,
  Play,
  FileCheck2,
  MousePointer2,
  Monitor,
  Palette,
  Users,
  Zap,
  Sparkles,
  FileText,
  CodeXml,
  Smartphone,
  Tablet,
  Search,
  Settings,
  Layers,
  House,
  Check,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { Brand, Button } from './ui'

const features = [
  [
    Sparkles,
    'Understand & Discover',
    'Find missing details, clarify vague wording and ask the right questions with BR.',
  ],
  [Monitor, 'Design Visually', 'Choose a design style and customise a live website preview.'],
  [CodeXml, 'Define Technically', 'Plan features, user roles, system behaviour and edge cases with BR.'],
  [
    FileText,
    'Generate & Share',
    'Approve a version, download the PDF and assets, and share it with your developer.',
  ],
] as const
export const steps = [
  [FileText, 'Paste Your Idea', 'Share your project request in simple words.'],
  [Sparkles, 'Discover & Clarify', 'Review what’s clear and answer BR’s questions.'],
  [Monitor, 'Design & Define', 'Choose the look and specify how it should work.'],
  [FileText, 'Get Your Brief', 'Review, edit and copy a clear project brief.'],
] as const
const demoRequest = 'Build an online store for premium laptops.'
const motionQuery = '(prefers-reduced-motion: reduce)'
function StudioPreview() {
  const [paused, pause] = useState(() => window.matchMedia(motionQuery).matches)
  const [time, tick] = useState(() => (paused ? 71 : 0))
  useEffect(() => {
    const query = window.matchMedia(motionQuery)
    function change() {
      pause(query.matches)
      if (query.matches) tick(71)
    }
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      if (!document.hidden) tick((t) => (t + 1) % 148)
    }, 100)
    return () => clearInterval(timer)
  }, [paused])
  const stage = time < 40 ? 0 : time < 62 ? 1 : time < 96 ? 2 : time < 119 ? 3 : 4
  const pressed = [36, 82, 114].some((t) => time >= t && time < t + 3)
  return (
    <div className="art" data-paused={paused} data-stage={stage} data-pressed={pressed}>
      <button
        className="tour-control"
        aria-label={paused ? 'Play homepage demo' : 'Pause homepage demo'}
        onClick={() => pause(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
      <div aria-hidden="true">
        <div className="wave" />
        <div className="wave2" />
        <div className="studio">
          <aside>
            <b>
              <Layers />
              BriefReady
            </b>
            <span>
              Project <ChevronDown />
            </span>
            <span className={stage <= 1 ? 'chosen' : ''}>
              <Search />
              Discover
            </span>
            <span className={stage === 2 ? 'chosen' : ''}>
              <Palette />
              Design
            </span>
            <span className={stage === 3 ? 'chosen' : ''}>
              <Settings />
              Technical
            </span>
            <span className={stage === 4 ? 'chosen' : ''}>
              <FileText />
              Brief
            </span>
            <span>
              <Users />
              Collaboration
            </span>
          </aside>
          <section>
            <div className="row between">
              <b>E-commerce Website</b>
              <div className="preview-tools">
                <Monitor />
                <Tablet />
                <Smartphone />
              </div>
              <b className="fake-btn">Save</b>
            </div>
            <div className="fake-grid" data-customized={time >= 82}>
              <div>
                <div className="fake-nav">
                  <House /> Home <span>Products</span> About <span>Contact</span>
                </div>
                <div className="product">
                  <h3>
                    Shop the
                    <br />
                    Latest Tech
                  </h3>
                  <p>
                    High quality gadgets for
                    <br />a smarter lifestyle.
                  </p>
                  <b className="fake-btn">Shop Now</b>
                  <div className="laptop">
                    <div />
                    <i />
                  </div>
                </div>
              </div>
              <div className="custom">
                <b>Customize</b>Theme
                <div>
                  <i />
                  <i />
                </div>
                Font
                <div>
                  Inter <ChevronDown />
                </div>
                Colors
                <div>
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                Button Style
                <div>
                  <i />
                  <i />
                </div>
              </div>
            </div>
            {stage !== 2 && (
              <div key={stage} className="tour-scene">
                {stage === 0 ? (
                  <div className="tour-card">
                    <div className="tour-brow">
                      <Sparkles /> BriefReady
                    </div>
                    <strong>What would you like to build?</strong>
                    <div className="tour-input">
                      {demoRequest.slice(0, Math.max(0, Math.floor((time - 2) * 1.65)))}
                      <i />
                    </div>
                    <b className="fake-btn">
                      Analyse with BR <ArrowRight />
                    </b>
                  </div>
                ) : stage === 4 ? (
                  <div className="tour-paper">
                    <div className="tour-brow">
                      <Layers /> BriefReady <b>PDF</b>
                    </div>
                    <strong>Laptop Store</strong>
                    <span>Project brief</span>
                    <div className="tour-page">
                      <b>
                        Shop the
                        <br />
                        Latest Tech
                      </b>
                      <div className="laptop">
                        <div />
                        <i />
                      </div>
                    </div>
                    <div className="tour-rule" />
                    <div className="tour-rule" />
                    <div className="tour-ready">
                      <FileCheck2 /> PDF generated
                    </div>
                  </div>
                ) : (
                  <div className="tour-card">
                    <div className="tour-brow">
                      {stage === 1 ? <Sparkles /> : <CodeXml />}{' '}
                      {stage === 1 ? 'BR analysis' : 'Technical decisions'}
                    </div>
                    <strong>{stage === 1 ? 'Your store needs' : 'Ready to build'}</strong>
                    {(stage === 1
                      ? ['Laptop catalogue', 'Product comparison', 'Secure checkout']
                      : ['Guest checkout', 'Card payments', 'Email receipts']
                    ).map((label, i) => (
                      <div key={label} className="tour-item" style={{ animationDelay: i * 0.22 + 's' }}>
                        <Check />
                        {label}
                      </div>
                    ))}
                    {stage === 3 && (
                      <b className="fake-btn">
                        Generate brief <ArrowRight />
                      </b>
                    )}
                  </div>
                )}
              </div>
            )}
            <div
              className="tour-pointer"
              style={{
                left:
                  (time < 28
                    ? 21
                    : time < 40
                      ? 70
                      : time < 62
                        ? 49
                        : time < 74
                          ? 33
                          : time < 96
                            ? 85
                            : time < 105
                              ? 40
                              : time < 119
                                ? 70
                                : 87) + '%',
                top:
                  (time < 28
                    ? 51
                    : time < 40
                      ? 71
                      : time < 62
                        ? 61
                        : time < 74
                          ? 66
                          : time < 96
                            ? 32
                            : time < 105
                              ? 47
                              : time < 119
                                ? 78
                                : 86) + '%',
              }}
            >
              <MousePointer2 />
            </div>
          </section>
        </div>
        <div className="floating">
          {stage === 4 ? <FileCheck2 /> : stage === 2 ? <MousePointer2 /> : <Sparkles />}
          {
            [
              'Describe your idea',
              'BR finds requirements',
              'Live Visual Editing',
              'Confirm decisions',
              'Your brief is ready',
            ][stage]
          }
        </div>
      </div>
    </div>
  )
}
export function Landing({ signed }: { signed: boolean }) {
  const [open, set] = useState(false)
  const start = signed ? '/workspace' : '/signup'
  return (
    <div className="landing" id="home">
      <header>
        <div className="wrap row between">
          <Brand />
          <nav className={open ? 'show' : ''} onClick={() => set(false)}>
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#how">How it Works</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="row">
            {!signed && (
              <Button variant="outline" asChild>
                <Link to="/login">Log In</Link>
              </Button>
            )}
            <Button asChild>
              <Link to={start}>
                {signed ? 'Workspace' : 'Get Started'} <ArrowRight />
              </Link>
            </Button>
            <button className="mobile icon" aria-label="Toggle navigation" onClick={() => set(!open)}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="wrap">
            <div className="pitch">
              <span className="tag">
                <Sparkles />
                AI-Powered Project Planning
              </span>
              <h1>
                Turn Vague Ideas into
                <br />
                <em>Development-Ready</em>
                <br />
                Projects
              </h1>
              <p>
                Discover, design, define and share clear project requirements with AI, visual editing and
                smart guidance.
              </p>
              <div className="row ctas">
                <Button asChild>
                  <Link to={start}>
                    Start New Project <ArrowRight />
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link to="/demo">
                    <CirclePlay />
                    Try Demo
                  </Link>
                </Button>
              </div>
              <div className="perks">
                <span>
                  <Zap />
                  Clear Requirements
                </span>
                <span>
                  <Monitor />
                  Live Visual Design
                </span>
                <span>
                  <Users />
                  Easy Collaboration
                </span>
              </div>
            </div>
            <StudioPreview />
          </div>
        </section>
        <div className="wrap marketing">
          <section id="features">
            <span className="tag">Why BriefReady?</span>
            <h2>Everything You Need, in One Platform</h2>
            <p>
              From the first conversation to developer handover, keep your project decisions organised
              and easy to review.
            </p>
            <div className="four">
              {features.map(([Icon, title, copy]) => (
                <article key={title}>
                  <span className="tile">
                    <Icon />
                  </span>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              ))}
            </div>
          </section>
          <section id="how">
            <span className="tag">How It Works</span>
            <h2>From Idea to Project Brief in 4 Simple Steps</h2>
            <div className="four steps">
              {steps.map(([Icon, title, copy], i) => (
                <article key={title}>
                  <Icon />
                  <div>
                    <h3>
                      <b>{i + 1}</b>
                      {title}
                    </h3>
                    <p>{copy}</p>
                  </div>
                  {i !== 3 && <ArrowRight className="step-arrow" />}
                </article>
              ))}
            </div>
            <div className="example">
              <div>
                <span>Client request</span>
                <h3>“Build a modern online store with payments ASAP.”</h3>
                <Link to="/demo">
                  Explore the interactive example <ArrowRight />
                </Link>
              </div>
              <div>
                <p>
                  <Check />
                  Online store and payments
                </p>
                <p>
                  <Search />
                  What does “modern” look like?
                </p>
                <p>
                  <FileText />
                  Exact deadline and budget to be confirmed
                </p>
              </div>
            </div>
          </section>
          <section id="faq">
            <span className="tag">FAQ</span>
            <h2>Before you begin</h2>
            {[
              [
                'What can I do in this prototype?',
                'Discover requirements, customise a prototype and review technical decisions in an editable brief. Share a version with your developer and track progress.',
              ],
              [
                'Can I work without AI?',
                'Yes. Select Manual to review evidence, write your own answers and edit your checklist.',
              ],
              [
                'Who can see my draft?',
                'Your signed-in workspace keeps drafts private to your account. The interactive demo is temporary.',
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <ChevronDown />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        </div>
        <section className="end">
          <div className="wrap">
            <div className="laptop">
              <div>
                <CirclePlay />
              </div>
              <i />
            </div>
            <div>
              <h2>Ready to Plan Your Next Project?</h2>
              <p>Turn your idea into a clear, developer-friendly project brief.</p>
              <div className="row">
                <Button asChild variant="outline">
                  <Link to={start}>
                    Get Started Free <ArrowRight />
                  </Link>
                </Button>
                <Link to="/demo">Try Demo</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="row wrap between">
        <Brand />
        <a href="#home">Back to top ↑</a>
      </footer>
    </div>
  )
}
