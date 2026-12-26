# AGENTS.md

Context for AI assistants (and future me) working on this repo.

## What this is

Personal website of **Parker McEachern** — cybersecurity-focused CS student at Tennessee Tech (Cybersecurity concentration, expected May 2029), CompTIA Network+, red team focus, Proxmox home lab. Live at **https://parkermceachern.dev** (also www → apex 301).

## Architecture

- **Hosting**: Cloudflare Workers with static assets. No build step, plain HTML/CSS/JS.
- **Deploy flow**: `git push` to `master` (github.com/psmmastap/parkermceachern.dev) → Cloudflare Workers build runs `npx wrangler deploy` → live in ~1 min. Never deploy manually unless asked.
- **`wrangler.jsonc`**: custom domains `parkermceachern.dev` + `www.parkermceachern.dev` (`workers_dev: false`, so no *.workers.dev URL), assets from `public/`, `not_found_handling: "404-page"`.
- **`worker.js`**: tiny fetch handler — redirects `www.parkermceachern.dev` → apex, otherwise serves assets (`run_worker_first: true`).
- **Assets root is `public/`** — only that directory is deployed. Root-level files (README, wrangler.jsonc, worker.js, AGENTS.md) are never served.

## Page structure

- `/` — workstation: server illustration, projects, fastfetch
- `/lab/` — conceptual layer explorer and Flask lab. Keep the inline illustration in sync with the homepage.
- `/projects/racing-sim-rig/` — racing and stewardship
- `/experience/` — professional work history only
- `/resume/` — download and inline **PDF.js** viewer (`pdf-view.js`, locally hosted pdfjs-dist@4.10.38)
- `/blog/` — lab notes index. Give each post its own directory and update the links in `/lab/` and terminal routes in `public/script.js`.
- `/contact/` — GitHub (psmmastap), LinkedIn, email
- `/resources/` — literal grep-style search and category filters
- `/404.html` — terminal "command not found" page (echoes requested path)

## Design decisions (do not casually undo)

- Follow DESIGN.md and PRODUCT.md. Keep ordinary links alongside the fixed command menu. Never evaluate terminal input or connect the site to actual infrastructure.
- Portrait in fastfetch: `public/profile.webp`, cropped from `~/Downloads/aura_pic.jpeg`.
- Owner's resume: `~/Downloads/resume/v2_Fall_2026.pdf` (also copied to `public/resume.pdf`). Contains real PII — fine to serve, don't redistribute elsewhere.

## Conventions / gotchas

- **Relative asset paths** in all pages (`../style.css` from subpages) so local previews work. Exception: `404.html` uses root-absolute paths because it's served at arbitrary depths.
- Do **not** move assets back to repo root — `wrangler dev` watching the root caused an infinite reload loop; `public/` fixed it.
- `.assetsignore` in `public/` exists as belt-and-suspenders; root `.git`/secrets must never be deployable (an early deploy once leaked `.git/` — fixed).
- Never commit secrets/API tokens. Anything committed is permanently public (repo is public).
- Page transitions are native cross-document view transitions (`@view-transition` in `style.css`, `pairUp` in `script.js`). New pages need `blocking="render"` on the `script.js` tag so the theme and transition names are set before first paint.
- Local preview: `npx wrangler dev` (port 8787), NOT a static file server — wrangler exercises the real 404/trailing-slash behavior.
- Campus DNS (tntech.edu) negative-caches new DNS records up to 30 min; "site not resolving" right after adding domains is usually that, not a deploy problem.

## Decisions made (don't relitigate without asking)

- Site stays on **Cloudflare**, not self-hosted on the Proxmox server (availability for a portfolio site beats the learning value; the owner has a home lab already).
- If home-hosting services later: use **cloudflared tunnel**, never open router ports.
- Card-based layout was tried and rejected; terminal layout is the keeper.
- Domain: **parkermceachern.dev** (owned, on Cloudflare). Previously `psm.observer` — migrated Oct 2026 (repo, worker, and domain all renamed).
