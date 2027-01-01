# Dharma Diary / Дневник духовной практики

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/Vputewestvie/Apka-po-Dharme/actions/workflows/ci.yml/badge.svg)](https://github.com/Vputewestvie/Apka-po-Dharme/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6.svg)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020.svg)](https://workers.cloudflare.com/)
[![Telegram Mini App](https://img.shields.io/badge/Telegram-Mini%20App-26A5E4.svg)](https://core.telegram.org/bots/webapps)

[English](#english) | [Русский](#русский)

---

## English

**Dharma Diary (`Apka-po-Dharme`)** is an open-source Telegram Mini App built as a personal companion for daily spiritual practice. It combines structured practice planning, guided timers, ambient soundscapes, journaling, and optional AI assistance in a single lightweight monorepo deployable to **Cloudflare Workers + D1** or **Docker Compose**.

### Features

- **Unified Practices & Daily Plan** — organize daily routines, reusable practice sets/pools, and automatic daily reports.
- **Pranayama & Japa Tools** — dedicated pranayama tab and japa counter with reliable timer controls.
- **Sound Bath Player** — built-in library of long-form singing bowl tracks (5 bowls) and nature ambience (15 sounds) with thematic artwork.
- **Practice Diary & AI Assistance** — persistent practice journal (entries survive practice deletion), conversational AI day-plan composer, auto-creation of missing practices, and AI diary analysis via OpenRouter / Google AI Studio with configurable fallback models.
- **Scheduled Notifications** — cron-triggered reminders delivered via the Telegram Bot (runs every minute on Cloudflare Workers or via the bot worker in Docker).
- **Security Hardening** — strict Telegram `initData` HMAC-SHA256 verification (hex64 validation + `timingSafeEqual`), webhook secret validation, and separate `INTERNAL_API_TOKEN` for bot-to-API calls.

### Architecture

```text
apps/
  api/          — Backend API (Cloudflare Workers entry + Node.js/TypeScript server)
  mini-app/     — Telegram Mini App frontend (React + Vite)
  bot/          — Telegram Bot (notifications & launch entry point)

packages/
  domain/       — Domain layer (entities & business rules)
  database/     — Infrastructure layer (SQLite / Cloudflare D1 repositories)
  ai-adapter/   — AI provider abstraction (Google AI Studio / OpenRouter)
  shared/       — Shared types and utilities
```

### Live URL

- Configured Worker URL: `https://dharma-diary.vputewestvie.workers.dev` (designed to be launched as a Telegram Mini App).

### Quick Start (Local Development)

Requirements: **Node.js 18+**, **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# For local Mini App testing in a regular browser, also set VITE_DEV_USER_ID in apps/mini-app/.env

# 3. Run API and Mini App in separate terminals
npm run dev:api       # http://localhost:3001
npm run dev:mini-app  # http://localhost:5173
```

### Deploy on Cloudflare Workers + D1

```bash
# Create D1 database and set database_id in wrangler.jsonc
npm run d1:create

# Apply migrations locally or remotely
npm run d1:migrate:local
npm run d1:migrate

# Configure secrets (never commit these)
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put INTERNAL_API_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put OPENROUTER_MODEL

# Build Mini App assets and deploy Worker
npm run worker:deploy
```

### Deploy with Docker Compose

```bash
cp .env.example .env
# Fill in TELEGRAM_BOT_TOKEN, INTERNAL_API_TOKEN, VITE_API_URL, MINI_APP_URL

docker-compose build
docker-compose up -d
docker-compose logs -f
```

### Environment Variables

See [`.env.example`](.env.example) for the complete list. Key variables:

- `TELEGRAM_BOT_TOKEN` — Telegram bot token from BotFather.
- `INTERNAL_API_TOKEN` — shared secret for internal bot-to-API notification endpoints.
- `TELEGRAM_WEBHOOK_SECRET` — secret token for Telegram webhook verification (Workers).
- `GOOGLE_API_KEY` / `GOOGLE_MODEL` — optional Google AI Studio credentials.
- `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` / `AI_FALLBACK_MODELS` — optional OpenRouter credentials.
- `ALLOW_DEV_AUTH=1` / `VITE_DEV_USER_ID` — **local development only**, never enable in production.

### Available Scripts

```bash
npm run typecheck          # TypeScript check across workspaces
npm run test               # Run API tests
npm run dev:api            # Start API dev server
npm run dev:bot            # Start Telegram bot
npm run dev:mini-app       # Start Mini App (Vite)
npm run build -w @app/mini-app
npm run worker:dev         # Local Cloudflare Workers dev server
npm run worker:deploy      # Build Mini App & deploy to Cloudflare Workers
npm run clean              # Clean build outputs
```

### Contributing

Issues and pull requests are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md), follow [`PROJECT.md`](PROJECT.md) and [`RULES.md`](RULES.md), keep secrets out of commits, and run `npm run typecheck`, `npm run test`, and `npm run build -w @app/mini-app` before submitting changes.

To report a security vulnerability privately, see [`SECURITY.md`](SECURITY.md).

### License

Distributed under the [MIT License](LICENSE).

---

## Русский

**Дневник духовной практики (`Apka-po-Dharme`)** — open-source Telegram Mini App для ежедневной духовной практики. Объединяет планирование практик, таймеры, звуковую библиотеку, дневник и опционального ИИ-помощника в одном монорепозитории с деплоем на **Cloudflare Workers + D1** или в **Docker Compose**.

### Возможности

- **Единый раздел «Практики» и план дня** — настройка расписания, переиспользуемые пулы-наборы и автоотчёт дня.
- **Пранаяма и Джапа** — отдельная вкладка «Пранаяма» и счётчик «Джапа» с надёжным управлением таймером.
- **Аудиоплеер и библиотека звуков** — длинные треки поющих чаш (5 чаш) и звуки природы (15 вариантов) с тематическим оформлением.
- **Дневник и ИИ-помощь** — записи дневника сохраняются даже после удаления практики; ИИ-составитель плана дня, автосоздание недостающих практик и анализ дневника через OpenRouter / Google AI Studio с резервными моделями.
- **Уведомления по расписанию** — отправка напоминаний через Telegram-бота (cron раз в минуту в Cloudflare Workers или фоновый процесс в Docker).
- **Безопасность** — строгая проверка Telegram `initData` по HMAC-SHA256 (валидация hex64 и `timingSafeEqual`), проверка секрета вебхука и отдельный `INTERNAL_API_TOKEN` для вызовов «бот → API».

### Структура проекта

```text
apps/
  api/          — Backend API (Cloudflare Workers и Node.js/TypeScript)
  mini-app/     — Telegram Mini App (React + Vite)
  bot/          — Telegram-бот (уведомления и запуск Mini App)

packages/
  domain/       — Доменный слой (сущности и бизнес-правила)
  database/     — Инфраструктурный слой (SQLite / Cloudflare D1)
  ai-adapter/   — Абстракция ИИ-провайдеров (Google AI Studio / OpenRouter)
  shared/       — Общие типы и утилиты
```

### Быстрый старт (локальная разработка)

Требования: **Node.js 18+**, **npm**.

```bash
# 1. Установка зависимостей
npm install

# 2. Настройка переменных окружения
cp .env.example .env
# Для локального запуска Mini App в обычном браузере задайте VITE_DEV_USER_ID в apps/mini-app/.env

# 3. Запуск API и Mini App в разных терминалах
npm run dev:api       # http://localhost:3001
npm run dev:mini-app  # http://localhost:5173
```

### Деплой на Cloudflare Workers + D1

```bash
# Создать базу D1 и подставить database_id в wrangler.jsonc
npm run d1:create

# Применить миграции (локально или удалённо)
npm run d1:migrate:local
npm run d1:migrate

# Задать секреты (не добавляйте их в git)
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put INTERNAL_API_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put OPENROUTER_MODEL

# Сборка Mini App и деплой Worker
npm run worker:deploy
```

### Деплой через Docker Compose

```bash
cp .env.example .env
# Заполните TELEGRAM_BOT_TOKEN, INTERNAL_API_TOKEN, VITE_API_URL, MINI_APP_URL

docker-compose build
docker-compose up -d
docker-compose logs -f
```

### Переменные окружения

Полный список находится в [`.env.example`](.env.example). Основные:

- `TELEGRAM_BOT_TOKEN` — токен Telegram-бота от BotFather.
- `INTERNAL_API_TOKEN` — общий секрет для служебных запросов «бот → API».
- `TELEGRAM_WEBHOOK_SECRET` — секрет для проверки Telegram webhook (Workers).
- `GOOGLE_API_KEY` / `GOOGLE_MODEL` — опционально, Google AI Studio.
- `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` / `AI_FALLBACK_MODELS` — опционально, OpenRouter.
- `ALLOW_DEV_AUTH=1` / `VITE_DEV_USER_ID` — **только для локальной разработки**, не включайте в production.

### Полезные команды

```bash
npm run typecheck          # Проверка типов TypeScript
npm run test               # Тесты API
npm run dev:api            # Запуск API в dev-режиме
npm run dev:bot            # Запуск Telegram-бота
npm run dev:mini-app       # Запуск Mini App (Vite)
npm run build -w @app/mini-app
npm run worker:dev         # Локальный запуск Cloudflare Worker
npm run worker:deploy      # Сборка Mini App и деплой в Cloudflare Workers
npm run clean              # Очистка артефактов сборки
```

### Участие в разработке

Приветствуются issues и pull requests. Ознакомьтесь с [`CONTRIBUTING.md`](CONTRIBUTING.md), правилами из [`PROJECT.md`](PROJECT.md) и [`RULES.md`](RULES.md), не коммитьте секреты и запускайте `npm run typecheck`, `npm run test` и `npm run build -w @app/mini-app` перед отправкой изменений.

Для приватного сообщения об уязвимостях используйте [`SECURITY.md`](SECURITY.md).

### Лицензия

Проект распространяется по лицензии [MIT](LICENSE).
