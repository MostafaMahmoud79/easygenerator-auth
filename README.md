# Auth Module

Sign up and sign in, end to end: a React + TypeScript front end and a NestJS + MongoDB API.
Built for the Easygenerator full-stack technical assessment.

|               |                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| **Live demo** | **[easygenerator-auth-assessment.vercel.app](https://easygenerator-auth-assessment.vercel.app)**       |
| **Email**     | `mostafa@example.com`                                                                                  |
| **Password**  | `Mostafa#Auth-2026!Qx7`                                                                                |
| **API docs**  | [easygenerator-auth-assessment.vercel.app/docs](https://easygenerator-auth-assessment.vercel.app/docs) |

You can also create your own account on the sign-up page.

## Screenshots

| Sign in                                  | Sign up with live validation                        |
| ---------------------------------------- | --------------------------------------------------- |
| ![Sign in](docs/screenshots/sign-in.png) | ![Sign up](docs/screenshots/sign-up-validation.png) |

| Application page (protected)                          | Mobile                                                                                                                                                            |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Application page](docs/screenshots/application.png) | <img src="docs/screenshots/mobile-sign-in.png" width="180" alt="Mobile sign in"> <img src="docs/screenshots/mobile-sign-up.png" width="180" alt="Mobile sign up"> |

## Features

- **Sign up** with name, email and password, validated as you type and again on the server.
- **Sign in**, then land on a protected page that reads _"Welcome to the application."_
- **Log out** revokes the session on the server, not just in the browser.
- Sessions end on their own when the token expires (with a clear message), and signing out in one
  tab signs out every open tab.
- Show/hide password, Caps Lock warning, and typed name/email kept after a refresh
  (the password is never stored).
- Responsive from small phones to large screens, keyboard and screen-reader friendly.

## Tech stack

| Layer     | Technology                                                                   |
| --------- | ---------------------------------------------------------------------------- |
| Front end | React 18, TypeScript, Vite, React Router                                     |
| Back end  | NestJS 11, TypeScript, MongoDB with Mongoose                                 |
| Auth      | JWT (Passport), bcrypt                                                       |
| Quality   | Jest, Supertest, Vitest, Testing Library, ESLint, Prettier                   |
| Delivery  | GitHub Actions CI, Vercel (static front end + serverless API), MongoDB Atlas |

## Run it locally

Requirements: Node.js 22+ and MongoDB (local install, or `npm run db:up` with Docker).

```bash
npm ci --include=dev
cp backend/.env.example backend/.env     # then set JWT_SECRET to a long random value
npm run dev
```

- App: <http://localhost:5173>
- API: <http://localhost:3000/api/v1>
- API docs: <http://localhost:3000/docs>

Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`.

## API

| Method | Path                    | Access       | Purpose                                      |
| ------ | ----------------------- | ------------ | -------------------------------------------- |
| POST   | `/api/v1/auth/sign-up`  | Public       | Create an account, returns a token           |
| POST   | `/api/v1/auth/sign-in`  | Public       | Email + password in, token out               |
| GET    | `/api/v1/auth/me`       | Bearer token | Current user (the protected endpoint)        |
| POST   | `/api/v1/auth/sign-out` | Bearer token | Revoke the user's tokens                     |
| GET    | `/api/v1/health`        | Public       | Service and database status (for monitoring) |

Sign-up and sign-in are public because they are how a client gets a token. Protected routes expect
`Authorization: Bearer <token>` and answer 401 without a valid one.

Password rules (same on both sides): at least 8 characters, one letter, one number and one special
character, at most 72 bytes (bcrypt's limit).

## Tests

```bash
npm test          # all suites
npm run test:cov  # same suites with coverage; fails below 100%
npm run lint
npm run typecheck
npm run format:check
```

202 automated tests with **100% coverage** (statements, branches, functions and lines) on both the
API and the front end. CI runs on every push to main and on every pull request, and fails the build
if coverage drops below the enforced thresholds.

- **83 API unit tests**: password policy, auth service and controller, JWT strategy, error filter,
  configuration and logging, serverless entry.
- **28 API end-to-end tests** over real HTTP against an in-memory MongoDB: every validation rule,
  duplicate email, bad or revoked tokens, oversized bodies, rate limiting, `no-store` caching, and
  the serverless handler serving health and API docs.
- **91 front-end tests**: validation rules, token expiry, the API client, the auth provider (storage
  failures, expiry, other tabs), each page, plus the real app rendered with a mocked API (route
  guards, session restore, error messages, password toggle, refresh-safe drafts).

## Security

- Passwords hashed with bcrypt (cost 12) and never returned by the API.
- Short-lived JWTs; signing out invalidates every token issued before it.
- Sign-up deliberately reveals that an email is taken (409) so the user gets a clear error, which is
  a known and accepted account-enumeration vector, while sign-in answers an unknown email and a
  wrong password identically.
- Strict server-side validation; unknown fields are rejected.
- Rate limiting on sign-up and sign-in, security headers (CSP, HSTS, frame blocking), CORS allowlist.
- API responses are sent with `Cache-Control: no-store`, so tokens and profiles are never cached.
- Logs never contain passwords, tokens or emails; unexpected errors return a generic message.
- The API refuses to start with a weak or example `JWT_SECRET`, or without a database in production.

## Trade-offs and next steps

- The token is kept in `localStorage` for simplicity. Next step: an httpOnly cookie with refresh
  tokens.
- Not in scope, and next on the list: email verification, password reset, per-device sign-out.
- The rate limiter is in memory (per instance); several instances would share it through Redis.

## Project structure

```text
backend/    NestJS API (auth, users, health, config, common)
frontend/   React app (pages, components, auth context, API client)
api/        Vercel serverless entry for the API
docs/       Screenshots
```

## AI usage

How AI was used in this project is described in [AI.md](./AI.md).
