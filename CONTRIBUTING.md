# Contributing to Dharma Diary (`Apka-po-Dharme`)

Thank you for your interest in contributing to Dharma Diary! This is an open-source Telegram Mini App built as a TypeScript monorepo (`apps/*`, `packages/*`) deployable to Cloudflare Workers + D1 or Docker Compose.

## Local Setup

Requirements: **Node.js 24+** (matching CI) and **npm**.

```bash
# 1. Install dependencies
npm ci

# 2. Copy environment template
cp .env.example .env
```

Never commit `.env`, `.dev.vars`, API keys, Telegram bot tokens, or local SQLite database files.

## Running Locally

```bash
npm run dev:api       # Backend API (http://localhost:3001)
npm run dev:mini-app  # Telegram Mini App (http://localhost:5173)
npm run dev:bot       # Telegram Bot (optional)
npm run worker:dev    # Local Cloudflare Workers server
```

## Checks Before Opening a Pull Request

Please make sure all CI checks pass locally before submitting a PR:

```bash
npm run typecheck
npm run test
npm run build -w @app/mini-app
```

## Repository Conventions

- Keep changes focused and minimal; follow the architecture and rules documented in [`PROJECT.md`](PROJECT.md) and [`RULES.md`](RULES.md).
- Keep all secrets out of source code and commits (use `.env` locally and `wrangler secret put` in production).
- Add or update Vitest tests when changing API routes, domain rules, or authentication logic.
- Use clear commit messages (e.g., `feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## Reporting Bugs & Requesting Features

- For bugs, open an issue using the **Bug Report** template.
- For feature ideas, open an issue using the **Feature Request** template.
- For security vulnerabilities, do **not** open a public issue — please follow [`SECURITY.md`](SECURITY.md).
