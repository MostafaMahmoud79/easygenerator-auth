# CLAUDE.md

Guidance for Claude Code (and other AI assistants) working in this repository.

## What this is

An authentication module for a technical assessment: React + TypeScript front end (`frontend/`),
NestJS + MongoDB API (`backend/`), npm workspaces. Deployed on Vercel: the front end as static
files, the API as one serverless function (`api/index.js` -> `backend/src/serverless.ts`).

## Commands

```bash
npm ci --include=dev        # always --include=dev: some machines set NODE_ENV=production globally
npm run dev                 # API on :3000, web on :5173 (Vite proxies /api)
npm run lint
npm run typecheck
npm test                    # API unit + API e2e (in-memory MongoDB) + front end (Vitest)
npm run test:cov            # same suites with coverage; both sides fail below 100%
npm run format:check        # Prettier, also run in CI
npm run build               # backend/dist + frontend/dist
```

Single suites: `npm run test --workspace backend`, `npm run test:e2e --workspace backend`,
`npm run test --workspace frontend`.

## Rules for changes

- Run lint, typecheck and the affected tests before calling a change done. CI runs all of them,
  with coverage: new code needs tests for every branch, and dead code is deleted, not tested.
- Validation rules live twice and must stay identical:
  `backend/src/common/constants/password-policy.ts` and `frontend/src/lib/validation.ts`
  (messages included). Change both, and the tests on both sides.
- The password limit is 72 **bytes** (bcrypt), not characters.
- Never log, persist client-side, or return passwords, tokens or emails. `useFormDraft` must not
  list a password field.
- All API errors go through `AllExceptionsFilter` and keep one shape
  (`statusCode`, `error`, `message`, `path`, `timestamp`, `requestId`).
- New environment variables: add them to `configuration.ts`, validate them in `env.validation.ts`,
  document them in `backend/.env.example`, and set them on Vercel.
- `app.setup.ts` is shared by `main.ts`, the serverless entry and the e2e tests: global pipes,
  filters and middleware belong there.
- Front-end styling uses the CSS variables at the top of `frontend/src/styles.css`. Keep text
  contrast at WCAG AA (dark text on the coral brand colour).
- Do not commit `.env` files or `.vercel/`.
- The web font lives in `frontend/public/fonts/` and is cached for a year: give a changed font a new
  file name (and update the preload in `index.html`).

## Deployment

`vercel.json` builds both workspaces, rewrites `/api/*` and `/docs*` to the function and everything
else to the SPA, and sets the security headers for static pages. Production env vars on Vercel:
`MONGODB_URI` (from the MongoDB Atlas integration), `MONGODB_DB_NAME`, `JWT_SECRET`, `TRUST_PROXY_HOPS=1`, `CORS_ORIGINS`, `LOG_PRETTY=false`. Pushes to
`main` deploy automatically.
