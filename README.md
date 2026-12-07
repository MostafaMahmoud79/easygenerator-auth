# Authentication module

Sign up and sign in, end to end: a React + TypeScript front end and a NestJS + MongoDB API.

Built for the Easygenerator full stack technical assessment. The brief asks for a production-ready
authentication module: a signup form (email, name, password with rules), a sign-in form, a page that
reads "Welcome to the application.", at least one protected endpoint, server-side validation and a
README. Everything below that is listed under "Beyond the brief" is there because the scoring
criteria reward production readiness, logging, error handling, tests, CI and API documentation.

## What is in the box

**Front end (React 18 + TypeScript, Vite)**

- `/sign-up` with name, email and password, inline validation on blur and on submit, and a live
  password checklist.
- `/sign-in` with email and password, and a clear error when the credentials are wrong.
- `/app` shows **"Welcome to the application."**, the signed-in user's details loaded from the
  protected endpoint, and a **Log out** button.
- Route guards: `/app` redirects to `/sign-in` when there is no valid session, and the auth pages
  redirect to `/app` when there is.
- Accessible forms: real labels, `aria-invalid`, `aria-describedby`, `role="alert"` on errors,
  visible focus rings, keyboard friendly, responsive down to small phones.

**API (NestJS 11 + MongoDB via Mongoose)**

| Method | Path                     | Protected | Purpose                                        |
| ------ | ------------------------ | --------- | ---------------------------------------------- |
| POST   | `/api/v1/auth/sign-up`   | no        | Create an account, returns an access token     |
| POST   | `/api/v1/auth/sign-in`   | no        | Exchange email + password for an access token  |
| GET    | `/api/v1/auth/me`        | **yes**   | Current user (the protected endpoint)          |
| POST   | `/api/v1/auth/sign-out`  | **yes**   | Revoke every outstanding token for the user    |
| GET    | `/api/v1/health`         | no        | Liveness + database state                      |

- Passwords hashed with bcrypt (cost 12), never stored or returned in plain text.
- JWT access tokens (HS256, 1 hour by default). Sign-out increments a per-user `tokenVersion`, so
  every token issued before that moment stops working immediately instead of living out its TTL.
- The same validation rules as the front end are enforced again with `class-validator`; unknown
  fields are rejected rather than silently dropped.
- One error shape for the whole API, unexpected errors logged with a stack trace and answered with a
  generic message.
- Structured request logging (pino) with a request id on every response and credential fields
  redacted.
- Rate limiting (`@nestjs/throttler`): 100 requests/minute globally, 15/minute on sign-up, 20/minute
  on sign-in.
- Helmet security headers, CORS allowlist from configuration, environment validated at startup (the
  API refuses to boot with a missing or short `JWT_SECRET`).
- OpenAPI/Swagger documentation at `/docs`.

## Tech stack

| Layer     | Choice                                                                 |
| --------- | ---------------------------------------------------------------------- |
| Front end | React 18, TypeScript, Vite 6, React Router 7, plain CSS                |
| Back end  | NestJS 11, TypeScript, Mongoose 8, MongoDB 7                            |
| Auth      | `@nestjs/jwt` + Passport JWT strategy, bcrypt                          |
| Tooling   | ESLint 9 (flat config), Prettier, Jest + Supertest, Vitest + Testing Library, GitHub Actions |

## Repository layout

```
.
├── .github/workflows/ci.yml      # lint, build, unit + e2e tests for both apps
├── backend/                      # NestJS API
│   ├── src/
│   │   ├── auth/                 # controller, service, DTOs, JWT strategy, guard
│   │   ├── common/               # exception filter, password policy, validators
│   │   ├── config/               # typed config + startup environment validation
│   │   ├── health/
│   │   ├── users/                # schema + repository-style service
│   │   ├── app.module.ts
│   │   ├── app.setup.ts          # pipes, filters, CORS, versioning (shared with e2e)
│   │   └── main.ts
│   └── test/                     # e2e suite against an in-memory MongoDB
├── frontend/                     # React app
│   └── src/
│       ├── api/                  # typed fetch client + error mapping
│       ├── auth/                 # AuthProvider, context, useAuth
│       ├── components/           # TextField, Alert, PasswordChecklist
│       ├── lib/validation.ts     # the client-side rules (mirrors the server)
│       ├── pages/                # SignUp, SignIn, Application, NotFound
│       └── routes/               # RequireAuth / RedirectIfAuthenticated
├── docker-compose.yml            # MongoDB for local development
└── package.json                  # npm workspaces: `npm run dev` starts both apps
```

## Requirements

- Node.js 22 LTS or newer (CI runs on 22; Node 20 reached end-of-life in April 2026)
- MongoDB 7, either locally installed or via Docker
- Docker is optional: it is only used to run MongoDB

## Quick start

```bash
# 1. install both workspaces
npm install

# 2. start MongoDB (skip if you already run one on 27017)
npm run db:up

# 3. configure the API
cp backend/.env.example backend/.env
#    then set JWT_SECRET to a long random value:
#    openssl rand -base64 48

# 4. run the API and the front end together
npm run dev
```

- Front end: http://localhost:5173
- API: http://localhost:3000/api/v1
- API docs: http://localhost:3000/docs

The Vite dev server proxies `/api` to `http://localhost:3000`, so no front-end environment variable
is needed in development.

> **If `npm install` skips dev dependencies** (no `jest`, `vite` or `tsc` afterwards), your shell
> has `NODE_ENV=production` set globally, which makes npm omit devDependencies. Run
> `npm ci --include=dev` instead. The front-end test config pins `NODE_ENV=test` for the same reason.

### Windows (PowerShell)

```powershell
npm ci --include=dev
npm run db:up                                   # or use a local MongoDB on 27017
Copy-Item backend.env.example backend.env
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
#   paste the output as JWT_SECRET in backend.env
npm run dev
```

`npm run db:up` needs Docker Desktop running. Without Docker, install MongoDB Community Server and
keep the default `MONGODB_URI`, or point it at any MongoDB you control.

Running the two halves separately:

```bash
npm run start:dev --workspace backend   # API with watch mode
npm run dev --workspace frontend        # Vite dev server
```

Production builds:

```bash
npm run build                # backend -> backend/dist, frontend -> frontend/dist
npm run start:prod --workspace backend
```

## Environment variables (backend)

Copy `backend/.env.example` to `backend/.env`. The API validates these at startup.

| Variable                 | Default                                          | Notes                                            |
| ------------------------ | ------------------------------------------------ | ------------------------------------------------ |
| `PORT`                   | `3000`                                           |                                                  |
| `NODE_ENV`               | `development`                                    |                                                  |
| `CORS_ORIGINS`           | `http://localhost:5173`                          | Comma separated list of allowed browser origins   |
| `MONGODB_URI`            | `mongodb://127.0.0.1:27017/easygenerator_auth`   |                                                  |
| `JWT_SECRET`             | –                                                | **Required**, at least 32 characters              |
| `JWT_EXPIRES_IN_SECONDS` | `3600`                                           | Access token lifetime                            |
| `BCRYPT_SALT_ROUNDS`     | `12`                                             | Lower it in tests to keep them fast              |
| `THROTTLE_TTL_SECONDS`   | `60`                                             | Global rate-limit window                         |
| `THROTTLE_LIMIT`         | `100`                                            | Requests per window per IP                       |
| `LOG_LEVEL`              | `debug` (dev) / `info` (prod)                    | pino level                                       |
| `LOG_PRETTY`             | `true` (dev) / `false` (prod)                    | Human-readable logs locally, JSON in production   |

The front end reads one optional variable, `VITE_API_URL`, which defaults to the relative `/api/v1`.
Set it when the built front end is served from a different origin than the API.

## Validation rules

The same rules exist on both sides: `backend/src/common/constants/password-policy.ts` and
`frontend/src/lib/validation.ts`. The server always re-validates, so the client rules are for
feedback, not for safety.

| Field    | Rule                                                                          |
| -------- | ----------------------------------------------------------------------------- |
| Email    | Valid email format, trimmed and lower-cased, at most 254 characters            |
| Name     | At least 3 characters, at most 60, trimmed, inner whitespace collapsed         |
| Password | At least 8 characters and at most 72 bytes; at least one letter, one number and one special character |

The ceiling comes from bcrypt, which only reads the first 72 **bytes** of a password: anything after
that is ignored, so a different password sharing those bytes would sign in. The limit is therefore
measured in UTF-8 bytes on both sides (an accented letter takes 2 bytes, an emoji 4), which for plain
ASCII passwords is the same as 72 characters. Sign-in also treats an over-long password as wrong.

## API examples

```bash
# sign up
curl -X POST http://localhost:3000/api/v1/auth/sign-up \
  -H 'Content-Type: application/json' \
  -d '{"name":"Mostafa Mahmoud","email":"mostafa@example.com","password":"Str0ng!Pass"}'

# sign in
curl -X POST http://localhost:3000/api/v1/auth/sign-in \
  -H 'Content-Type: application/json' \
  -d '{"email":"mostafa@example.com","password":"Str0ng!Pass"}'

# protected endpoint
curl http://localhost:3000/api/v1/auth/me -H "Authorization: Bearer $TOKEN"

# sign out (revokes all tokens for the user)
curl -X POST http://localhost:3000/api/v1/auth/sign-out -H "Authorization: Bearer $TOKEN"
```

Successful sign-up and sign-in:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "tokenType": "Bearer",
  "expiresIn": 3600,
  "user": {
    "id": "6b16877424c1d61c2200117d",
    "email": "mostafa@example.com",
    "name": "Mostafa Mahmoud",
    "createdAt": "2026-12-07T10:16:20.818Z"
  }
}
```

Errors share one shape, including the request id for correlation with the logs:

```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Invalid email or password.",
  "path": "/api/v1/auth/sign-in",
  "timestamp": "2026-12-07T10:16:21.087Z",
  "requestId": "d34bdd32-f839-45ee-9169-a3e4d66257b0"
}
```

| Status | When                                                     |
| ------ | -------------------------------------------------------- |
| 400    | Validation failed (message is an array of field errors), malformed JSON |
| 401    | Wrong credentials, missing/expired/revoked token         |
| 409    | Email already registered                                 |
| 413    | Request body larger than 100 KB                          |
| 429    | Rate limit exceeded                                      |
| 500    | Unexpected failure (details are logged, not returned)    |

## Tests

```bash
npm test                                        # everything below
npm run test --workspace backend                # unit: password policy, AuthService
npm run test:e2e --workspace backend            # e2e: real HTTP stack + in-memory MongoDB
npm run test --workspace frontend               # unit: validation rules (Vitest)
```

- **25 unit tests** on the API: the password policy edge cases (including the 72-byte bcrypt
  limit), startup environment validation, and `AuthService` behaviour with mocked dependencies
  (duplicate email, hashing, duplicate-key race, wrong password, over-long password, sign-out).
- **24 e2e tests** against the real Nest application and a real MongoDB (started in memory by
  `mongodb-memory-server`, so no local database is needed): happy paths, every validation rule,
  duplicate email, unknown fields, malformed JSON, oversized bodies, missing/malformed/forged/expired
  tokens, token revocation on sign-out, and the sign-in rate limit.
- **34 front-end tests**: 25 on the validation rules (including the exact messages the form shows)
  and 9 that render the real app in jsdom with a mocked API: route guards, session restore, a
  rejected token being dropped, sign-in, wrong credentials, log out, the duplicate-email field error
  and focus moving to the first invalid field.

`npm run lint` and `npm run typecheck` run ESLint and `tsc --noEmit` for both workspaces.

The e2e suite downloads a MongoDB binary the first time it runs; set `MONGOMS_SYSTEM_BINARY` to use a
local `mongod` instead.

## CI

`.github/workflows/ci.yml` runs on every push to `main` and on pull requests: lint, build, unit tests
and e2e tests for the API, and lint, typecheck, unit tests and production build for the front end.

## Security decisions

- **bcrypt at cost 12**, hashed in the service layer, and the hash column is `select: false` in the
  schema so it cannot leak through an ordinary query.
- **Short-lived JWTs with server-side revocation.** Sign-out increments `tokenVersion`; the JWT
  strategy compares the claim against the stored value on every request, so a stolen token dies at
  logout instead of at expiry.
- **No account enumeration.** Wrong password and unknown email return the identical message, and a
  dummy bcrypt comparison keeps the response time similar for both.
- **Validation is server-side.** `whitelist` + `forbidNonWhitelisted` mean unknown fields are a 400,
  not something that silently reaches the database.
- **Rate limiting on the credential endpoints** slows down password guessing.
- **Helmet, a CORS allowlist, and startup validation of the environment.** The API will not start
  with a weak `JWT_SECRET`.
- **Logs never contain credentials or emails.** pino redacts the authorization header, cookies and the
  password/email fields of the request body, and failed sign-ins are logged by request id, not email.
- **Unexpected errors are opaque to the client** and fully logged server-side. Client errors raised
  before Nest sees the request (oversized or malformed body) keep their 4xx status instead of becoming
  a 500.
- **The API refuses to start in production with the example `JWT_SECRET`** from `.env.example`.

## Design decisions and trade-offs

- **JWT instead of server sessions** keeps the API stateless and easy to scale; the trade-off is that
  a token cannot be shortened once issued, which is why sign-out revokes by version instead.
- **The token is stored in `localStorage`** because the API and the front end are separate origins in
  this setup, and it keeps the client simple. For a same-origin deployment I would move to an
  httpOnly, `SameSite=Lax` cookie plus CSRF protection, and add refresh tokens so the access token
  can be minutes long rather than an hour.
- **Sign-up returns a token** so the user lands on the application page immediately instead of being
  bounced to a sign-in form.
- **A monorepo with npm workspaces** keeps one `npm install`, one lockfile and one `npm run dev` for
  the whole task. Each app still has its own `package.json` and can be deployed separately.
- **No refresh-token rotation, no email verification, no password reset.** All three are real
  product requirements but outside the brief; they would be the next slice of work.

## Known limitations

- Signing out revokes every token for that user, not just the current device.
- No pagination or user listing endpoints: this module only does authentication.
- The rate limiter uses in-memory storage, which is per instance. With more than one API instance it
  needs a shared store (Redis). Behind a reverse proxy, Express's `trust proxy` must be configured so
  the limiter sees client IPs rather than the proxy's.
- The access token lives in `localStorage`, so an XSS bug in the front end could read it (see the
  trade-off above). React escapes all rendered values and the app renders no raw HTML.
- Sign-up necessarily reveals that an email is registered (409). Sign-in does not.
- The front end checks the session once, on load. If the token expires while the app page is open,
  the user finds out on the next reload.
- Swagger UI is served in every environment, including production.
- `npm audit` reports 0 vulnerabilities in runtime dependencies. Moderate advisories remain in
  dev-only tooling (`glob`/`minimatch` under Jest 29 and the Nest CLI); fixing them needs Jest 30 and
  Nest CLI 12, which are breaking upgrades and do not affect the shipped code.

## AI usage

The task requires a note on how AI was used. It is in [AI.md](./AI.md).
