# BriefReady · Discovery, design and developer handover

BriefReady turns a project request into an editable brief. It separates confirmed details, unclear language and missing decisions, then guides the client through questions, optional visual design, technical choices and developer handover.

## Run locally

Use Node 24 and npm. From the repository root run the following commands. The first command restores dependencies when needed.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the loopback URL printed by Vite. **Log in to demo account** on the login and signup screens opens an isolated workspace without credentials. **Get Started** creates a private local account with an email and password. Use test credentials. The local mode does not verify email or send reset links. Developers start in their shared inbox. Invitations appear in the app for existing accounts.

Leave both Supabase settings empty to use the bundled development API. SQLite stores accounts, session digests, private projects, revision history, approved packages, grants and collaboration in .local/briefready.sqlite. Passwords are salted and hashed via Node scrypt. This local setup is intended for a single trusted computer. Do not expose the Vite server on a public network. Draft content is stored on disk without application-level encryption.

## Guided review

Paste a request such as "I need a simple website where people can book a haircut." Select **Analyse with BR**, review the original wording and evidence, then choose **Move to questions**. Each round has up to seven adaptive questions. **Get brief** opens the draft at any stage. The draft can be edited, copied and downloaded as PDF. Use **Full workspace** for the detailed checklist and follow-ups.

Choose **Design your website** or **Skip design**. Approval opens the design confirmation questions before Technical. Skipping both stages still offers visual, animation and layout choices. Unanswered decisions stay open.

## Visual and technical design

From discovery, use **Design** to open the three-panel Puck editor and **Technical** for scenario decisions. Open the [sample studio](http://127.0.0.1:5173/demo#design) or [technical plan](http://127.0.0.1:5173/demo#technical) on the default development server. Use the plus icon for the component library, the eye for preview and the Layers button to select sections. Browser demo edits are temporary. Signed-in changes autosave. The current approval can be restored after edits.

With the development server running on 5173, `npm run check:catalogue` runs the template overflow check in Chrome.

## Review, export and collaborate

Open [Developer Handover](http://127.0.0.1:5173/demo#handover) to try the temporary storefront or [review a draft](http://127.0.0.1:5173/demo#review). For a saved project, select Handover in Discovery or either studio. Review the 37 sections and approve a version. Download its PDF or ZIP and edit a personal copy of its prompt. Sharing is optional.

Use two separate browser profiles for a client and developer. Share a version with the developer's registered email. The developer can accept, ask BR, send requests and track work. Each later approval requires its own invitation. Revoking a version cannot recall downloaded files.

## BR and its fallback

Local classification and the question tree work immediately. BR Assisted and Let BR Decide also request a model review for new signed-in projects. With a local model, both saved projects and the temporary demo can request project-aware suggestions for Discovery, website text, design choices and technical planning. Guest requests use only submitted demo context. The existing private review route still requires sign-in. Suggestions remain provisional. Manual editing, saving and copying work offline from the model.

For optional local inference on Windows, run the following PowerShell command from the project root. It verifies an existing model or downloads roughly 1.83 GB. The model stays out of Git.

```powershell
./scripts/local-model.ps1
```

This uses the [Qwen3 1.7B Q8 model](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF) via node-llama-cpp on CPU. Alternatively set OLLAMA_MODEL in .env.local to the name of an installed model served at 127.0.0.1:11434 and restart. Without a model, guided questions and templates are available. The local server handles one inference at a time and limits prompt size. Review every generated suggestion and any extracted wording.

For optional local screenshot analysis and image generation on Windows, review and run `./scripts/studio-models.ps1`. The switches `-VisionOnly` and `-ImageOnly` let you select one download. Model weights and machine-specific configuration stay local.

The example images in public/storefront are ready for use. The preview refresh script also has a small input archive made from the same public screenshots and design. No private project exports are required.

## Verify and preview

```sh
npm run lint
npm test
npm run e2e
npm run build
npm run preview
```

Playwright uses installed Chrome and starts a separate server with in-memory storage. BR_BROWSER can select another installed Chromium channel. Local preview includes the API through Vite. Opening dist directly provides no local API. Do not publish a local-only build.

## Optional hosted path

1. Create a Supabase project and apply [the discovery migration](supabase/migrations/001_discovery.sql) followed by [private media storage](supabase/migrations/002_media.sql) and [release access and storage](supabase/migrations/003_handover.sql) in order, once. Configure email/password auth and your callback origin. Keep the service key out of the app. Use the public URL and publishable key in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY **at build time**.
2. Build and host dist as a single-page application on Pages. Bind the Worker configured in wrangler.jsonc to the same site's /api/assist path. Use the static frontend directory only to avoid a duplicate automatic Functions deployment. The handler is shared with the Functions entry point. The Worker requires AI and BR_LIMIT bindings plus SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and BR_MODEL set at runtime. Verify that the rate-limit namespace is unused in your account.
3. Verify [model availability](https://developers.cloudflare.com/workers-ai/features/json-mode/) and [applicable usage costs](https://developers.cloudflare.com/workers-ai/platform/pricing/) for your actual account before selecting a structured-output model. No external model or account is preselected. The browser prompts before sending request data to Workers AI. The Worker checks the Supabase session, limits requests, and validates JSON and source matches.
4. Run `npx wrangler deploy --dry-run` for a local package check. Repeat sign-in, data isolation, failure recovery, inference and mobile checks on an authorised staging URL before release. This workspace has no live cloud configuration.

## Credits

The user-provided BriefReady references guide the UI. The dashboard thumbnail strip uses CSS windows onto reference 03, so its complete supplied mockup is included in the build. Replace it with standalone cleared thumbnail assets before public publication. React, Router, Zustand, Tailwind, shadcn-style Button, Radix, Lucide, Inter, Poppins, Zod, Supabase, Workers, node-llama-cpp, Puck, Konva, React PDF Renderer, html-to-image, JSZip and test dependencies are tracked in the npm lockfile. Codex assisted with planning, implementation and tests. The AI model file is downloaded separately and retains its upstream terms.
