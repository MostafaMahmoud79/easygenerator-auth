# How I used AI on this task

I used Claude to write this codebase. It wrote the large majority of the lines; I set the
requirements, made the decisions that shaped the design, and reviewed and ran everything before
pushing. Below is the honest breakdown: what came from Claude, what I changed, where it was wrong,
and what I would do differently.

## The split

- **Claude:** the project scaffolding, the NestJS module structure, the DTOs and validation
  decorators, the JWT strategy, the exception filter, the React pages and components, the CSS, the
  test suites, the CI workflow and the first draft of this README.
- **Me:** the brief it worked from, the stack choices, the security decisions listed below, the
  review of every file, and running the thing: install, build, lint, tests, and a manual pass through
  the UI and the API with curl.

I did not hand-write the files it produced, and I am not going to pretend otherwise. What I can say
is that I read them, and the parts I disagreed with are listed here.

## Prompts that worked

Short, specific prompts with the rules spelled out gave usable output on the first try. The one that
set up the backend:

> Build a NestJS + MongoDB authentication module. Endpoints: POST /auth/sign-up, POST /auth/sign-in,
> GET /auth/me (protected), POST /auth/sign-out. Email must be a valid email, name at least 3
> characters, password at least 8 characters with a letter, a number and a special character.
> Enforce the rules on the server with class-validator DTOs. Hash passwords with bcrypt. Issue a JWT
> and protect /auth/me with a Passport JWT guard. Use a consistent error shape for every failure.
> Add Swagger, helmet, rate limiting on the auth routes, and structured logging that never logs
> passwords or tokens. Write e2e tests with supertest against mongodb-memory-server.

Three things made the difference:

1. **Naming the exact validation messages up front.** Asking for "Name must be at least 3 characters
   long." as a literal string meant the API and the form ended up with identical copy, which is
   normally where this kind of feature drifts.
2. **Asking for the "why" in the security parts.** "Explain why the token version approach works"
   produced a better implementation than "add logout", because the explanation is what let me check
   the guard actually compares the claim on every request.
3. **Asking for tests in the same prompt as the feature.** When I asked for tests afterwards, the
   tests described the code that existed. Asking together produced tests that describe the
   requirement.

What worked less well: vague prompts like "make it production ready". The output was a pile of
plausible extras (an interceptor that did nothing useful, a config module with three layers of
indirection) that I removed.

## Where Claude was wrong, and what changed

- **e2e tests could not boot the app.** The config module validates the environment when `AppModule`
  is imported, which happens before any `beforeAll` runs, so setting the test database URI inside the
  test file was too late. Fixed by starting the in-memory MongoDB in a Jest `globalSetup` and
  exporting the environment there, before any module loads.
- **Password length had no upper bound.** The first version accepted any length, which quietly
  breaks bcrypt: it only reads the first 72 bytes, so two long passwords sharing a prefix would
  collide. The policy now caps at 72 and the front end says why.
- **Logout was client-side only.** The first version just deleted the token in the browser, which
  means a copy of it keeps working until it expires. Replaced with a `tokenVersion` claim checked
  against the database on every request, and an e2e test that proves the old token is rejected after
  sign-out.
- **Sign-in leaked whether an email exists** through response timing, because the code skipped bcrypt
  when the user was missing. Added a dummy comparison against a fixed hash so both paths cost the
  same.
- **Duplicate email was a 500 on a race.** The check-then-insert is not atomic; two simultaneous
  sign-ups hit the unique index and the raw Mongo error surfaced. Now the duplicate-key error is
  translated to the same 409 as the friendly check.
- **Smaller compile and lint failures:** the health endpoint indexed a tuple with a number, an
  interface extended Express's `Request` in a way that clashed with the logger's `id` property, and an
  unused re-export was left in the auth service. All caught by `tsc` and ESLint, all fixed.

## Decisions I made differently from what Claude suggested

- **No form library and no schema library.** It suggested zod plus react-hook-form. For four fields
  and three rules that is more moving parts than the feature, so the validation lives in
  `frontend/src/lib/validation.ts` as plain functions with their own unit tests, and the form state is
  three `useState` hooks.
- **No refresh tokens.** It proposed an access token plus a rotating refresh token with a sessions
  collection. That is the right answer for a product with long sessions; for this task it doubles the
  surface and the tests. One short-lived access token with version-based revocation is defensible and
  I can explain every line of it.
- **No response envelope.** It wrapped every response in `{ data, meta }`. The API returns the
  resource directly and uses one error shape for failures, which is less ceremony for five endpoints.
- **Errors are one filter, not per-module handlers.** A single `AllExceptionsFilter` gives the whole
  API the same error body, including the request id that ties it to the log line.
- **The 409 on a duplicate email is also mapped in the front end** to the email field rather than
  shown as a banner, because that is where the user can fix it.

## What I checked by hand

- `npm install`, `npm run build`, `npm run lint`, `npm run typecheck` in both workspaces.
- 59 automated tests: 17 unit tests on the API, 19 e2e tests against a real MongoDB, 23 on the
  front-end rules. All passing.
- A manual pass in the browser: sign up with invalid input (each field shows its own message), sign
  up successfully, land on "Welcome to the application.", log out, sign in with the wrong password
  (banner, no field errors), sign in correctly, then visit `/app` with the session cleared and get
  redirected to `/sign-in`.
- The API with curl: sign-up, duplicate sign-up (409), invalid payloads (400 with the field
  messages), sign-in, `/auth/me` with and without a token, sign-out, then `/auth/me` again with the
  revoked token (401). Also confirmed the stored document contains a bcrypt hash and no plain text,
  and that the email field has a unique index.
- Swagger at `/docs` lists all five routes and the bearer scheme works from the UI.

## Second pass: an AI-assisted audit

After the first version was finished, I ran a separate review pass: Claude was asked to act as a
senior reviewer and security auditor, verify every requirement and claim against the running code
instead of trusting this file or the README, and fix only genuine problems. That pass is also AI
work, so it is listed here. It confirmed the original 59 tests (17 + 19 + 23) by running them, then
found problems the first pass and its tests had missed:

- **The bcrypt fix above was incomplete.** The cap was 72 _characters_, but bcrypt's limit is 72
  _bytes_. A password of 60 accented letters plus a suffix (72 characters, 132 bytes) was accepted,
  and a _different_ password sharing its first 72 bytes then signed in successfully: confirmed
  against the running API. The limit is now counted in UTF-8 bytes on the server and in the form,
  and sign-in treats an over-long password as wrong. Unit and e2e tests cover it.
- **Oversized request bodies returned 500.** Express's body parser rejects them with a 413 before
  Nest sees the request, and the global filter turned every non-Nest error into a 500. The filter
  now keeps the 4xx status of such errors.
- **The error label was inconsistent.** Guard rejections answered `"error": "UnauthorizedException"`
  (a class name) while everything else said `"Unauthorized"`. The filter now uses the standard HTTP
  reason phrase.
- **Failed sign-ins logged the email address**, although the README said emails never reach the logs.
  The log line now relies on the request id.
- **The duplicate-email error was shown twice** (banner and field), not "rather than a banner" as
  described above. The form now shows it on the email field only.
- **The production config accepted the placeholder `JWT_SECRET`** from `.env.example`. The API now
  refuses to start with it in production.
- **A runtime dependency had a high-severity advisory** (React Router 6). It was upgraded to 7, and
  Vitest from 2 to 5 for critical/high advisories in the test tooling. CI moved from Node 20 (end of
  life) to Node 22, which Vitest 5 requires. Vitest 4 was tried first and rejected: on Windows, when
  the shell reports the working directory with a lower-case drive letter (`e:\...`, as Git Bash and
  VS Code terminals can), it loaded its runner twice and every front-end suite failed. Vitest 5 does
  not.
- **Tests that were missing:** route guards, session restore, logout and the sign-in flow in the
  browser app (jsdom + Testing Library), expired tokens, malformed and oversized bodies, the rate
  limit, and startup environment validation. Focus now moves to the first invalid field when a form
  is submitted with errors.

What the audit pass actually ran: `npm ci`, ESLint and `tsc` for both workspaces, all test suites
(83 tests: 25 API unit, 24 API e2e, 34 front end), both production builds, and the API built in
production mode against a throwaway MongoDB, exercised with curl: sign-up, duplicate, invalid
email/name/password, sign-in right and wrong, `/auth/me` without, with an invalid and with a valid
token, sign-out revoking every earlier token, NoSQL operator payloads (400), malformed and oversized
bodies, the 429 after repeated sign-ins, CORS for an unlisted origin, the stored document (bcrypt
hash, unique email index), and the logs (no passwords, tokens or emails). It did not drive a real
browser; the front end was verified through the jsdom tests and the Vite dev-server proxy.

## Third pass: deployment and polish

The last round, also done with Claude, put the project online and tightened the UX. Problems it found
along the way:

- **A startup failure crashed the serverless function.** The config module validates the
  environment while `AppModule` is imported, and `NestFactory` calls `process.exit` on startup
  errors by default. On Vercel either one killed the function with a bare 500 page. The serverless
  entry now imports the module inside its guarded start-up with `abortOnError: false`, so callers get
  the API's JSON 503 and the next request retries. A unit test covers it.
- **Production could silently use a local database.** Without `MONGODB_URI` the API fell back to
  `127.0.0.1`. It now refuses to start in production without one.
- **The rate limiter would see the proxy, not the user.** Behind Vercel every request comes from the
  platform's proxy, so all visitors would have shared one limit. `TRUST_PROXY_HOPS` now tells Express
  how many proxies to trust, and it is validated at startup.
- **UX additions, each with a test:** show/hide password (re-masked while the form submits, so the
  browser never sees it as plain text), a Caps Lock warning, and name/email kept in `sessionStorage`
  across a refresh. The password is deliberately never stored.
- **Responses with tokens were cacheable.** Vercel adds `Cache-Control: public, max-age=0` to
  function responses. Every API response now says `no-store`, checked in the e2e suite.
- **An expired session stayed on screen.** The app only learnt about an expired token on the next
  reload. It now reads the token's `exp` claim, signs out at that moment (and when a sleeping tab
  wakes up), tells the user why, and follows sign-outs made in other tabs.
- **Design:** colours taken from easygenerator.com. White text on their coral is only 2.85:1, below
  WCAG AA, so buttons use dark text (6.7:1) and small coral text uses a darker shade. Their typeface
  (Qanelas Soft) is commercial, so the app self-hosts Nunito, the closest open alternative, which also
  keeps the Content Security Policy at `'self'`. The font is preloaded and the fallback is Arial
  scaled to Nunito's measured metrics, so text does not jump when the font arrives.

This time a real browser drove the UI (headless Edge, desktop and mobile sizes), which is also where
the README screenshots come from. At the end of this pass: 98 automated tests (29 API unit, 24 API
e2e, 45 front end), lint and type checks clean, CI green, deployed on Vercel.

## Fourth pass: full coverage

I asked for every line and branch to be tested, and for CI to enforce it. Unit and e2e runs are
merged into one coverage report on the API, and both sides now fail below 100%. Chasing the last
branches was useful mostly for what it removed:

- **Dead code.** An unused `hint` prop on the text field, an abort check that an earlier guard already
  covered, a `clearSession(ended)` flag that was always `true`, and a "first invalid field" check that
  could not fail. Each was deleted rather than tested.
- **Untestable shape.** The logger options were an inline factory in the module; extracted into
  `logger.options.ts` so redaction and request ids have their own test.
- **A leak the tests found.** The serverless e2e suite hung because the cached app kept its MongoDB
  connection open. `closeServerlessApp()` now closes it.
- **Two accuracy fixes.** The README claimed sign-up and sign-in never reveal whether an email
  exists; sign-up does (409), on purpose, and the README now says so. The 429 body showed the
  library's internal message; it is now "Too many attempts, please try again later.", with the
  status and `Retry-After` header unchanged.

Final state: 202 automated tests (83 API unit, 28 API e2e, 91 front end), 100% coverage on both
sides, lint, type and format checks clean.

## What I would do differently

- **Start with the test harness.** The config-loading problem cost me a debugging cycle that a
  global setup written first would have avoided.
- **Write the shared rules once and generate from them.** The password rules exist twice, in
  TypeScript on both sides, and I kept them in sync by hand. A small shared package, or generating
  the client rules from the OpenAPI schema, would remove that class of mistake.
- **Add the rate-limit e2e test.** I first verified the 429 by hand only; the audit pass above added
  the test, so a change to the throttle configuration can no longer silently disable it.
- **Dockerize the API and the front end** rather than only MongoDB in `docker-compose.yml`. It would
  make "run it" a single command for a reviewer.

If you are reading this to decide whether to hire me: the code is Claude's typing, the judgement
about what to keep is mine, and the list above is the part I would want to be asked about in an
interview.
