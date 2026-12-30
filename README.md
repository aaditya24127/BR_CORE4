# BriefReady

## Part 1 of 4 — Foundation & Requirement Discovery

BriefReady helps a client turn a rough project idea into an editable brief. This first release includes the animated homepage, local accounts, the project dashboard, guided questions, BR suggestions, draft editing and project history.

### Run on your computer

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local URL printed by Vite. Select **Try Demo** for a temporary project, or **Get Started** to create a local account and keep drafts between sessions. Use test credentials. Local accounts and project revisions live in `.local/briefready.sqlite`. Keep the development server on your own computer.

### Try discovery

1. Enter a request such as “Create a website for selling apples”.
2. Review the extracted requirements and answer the questions. You can skip an item, write a custom answer or ask BR for a suggestion when available.
3. Check which choices are confirmed, missing or still open. BR suggestions require client approval.
4. Select **View Brief** to review the draft, edit the wording or copy it for a developer. You can return to the automatic draft later.

The guided questions work without downloading a model. To enable local AI suggestions, set `OLLAMA_MODEL` in `.env.local` to a model already served by Ollama on `127.0.0.1:11434` and restart Vite. Alternatively, run `./scripts/local-model.ps1` in PowerShell to download and verify the Qwen3 1.7B Q8 model. Model weights are excluded from Git.

Leave the Supabase settings empty for the local prototype. The first database migration and the optional Workers AI adapter are included for development.

### Verification

```sh
npm run lint
npm test
npm run build
npm run e2e
```

The browser tests use Google Chrome and an isolated in-memory database. The dashboard uses the supplied reference artwork in `BriefReady-Capsule/references/03-dashboard.png` for the project idea thumbnails.

### Release plan

| Part | Scope |
| --- | --- |
| 1 | Foundation, accounts, requirement discovery and editable drafts |
| 2 | Visual Studio, Puck, templates, themes and design assets |
| 3 | Advanced AI, 3D editing, design confirmation and technical planning |
| 4 | Illustrated PDFs, asset packages, versioning, sharing and developer handover |

The homepage animation previews the complete workflow. This release ends at the editable discovery draft.
