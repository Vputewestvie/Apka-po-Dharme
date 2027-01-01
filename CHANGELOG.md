# Changelog

## [1.0.0] - 2027-01-01

### Added
- Migration to **Cloudflare Workers + D1** with static Mini App asset binding and minute-level cron notifications
- Unified **Practices & Daily Plan** experience with reusable practice sets/pools and automatic daily reports
- Dedicated **Pranayama** screen/tab and **Japa** counter with improved timer controls and UI polish
- Expanded **Sound Bath** library (5 singing bowls and 15 nature ambience tracks) with thematic artwork and fallback images
- Persistent **Practice Diary** (entries survive practice deletion) with **AI diary analysis** and conversational **AI day-plan composer** (auto-creating missing practices) via OpenRouter / Google AI Studio with fallback models
- Bilingual README (English / Russian) and MIT license
- GitHub Actions CI workflow (`.github/workflows/ci.yml`), `CONTRIBUTING.md`, `SECURITY.md`, and issue/PR templates

### Security
- Closed Telegram `initData` signature bypass with strict HMAC-SHA256 `hex64` format validation and `timingSafeEqual`
- Hardened webhook verification with `TELEGRAM_WEBHOOK_SECRET` and isolated bot-to-API calls with `INTERNAL_API_TOKEN`
- Added live `initData` signature verification script

### Fixed
- Resolved D1 foreign-key handling and timer stop behavior
- Improved error surfacing for AI day-plan generation and fallback handling for broken practice images

## [0.1.0] - 2026-07-18

### Added
- Telegram Mini App на Vite + React с нижней навигацией
- Backend API на Node.js + TypeScript с SQLite
- Telegram Bot с командами и запуском Mini App
- Domain Layer: Practice, Schedule, PracticeSession, DiaryEntry, Statistics, MaterialLink
- Библиотека практик с категориями и материалами
- Планировщик расписания: ручной, текст, голос, повтор вчера
- Таймер практик с паузой/продолжением/автозавершением
- Дневник: текстовые и голосовые записи
- Статистика: день/неделя/месяц/год, серии, любимые практики
- AI интеграция через Google AI Studio и OpenRouter с fallback
- Уведомления: утро/день/вечер/следующая практика/таймер
- Дизайн: светлая/тёмная тема, анимации, Inter, адаптация под мобильные
- Безопасность: Telegram init data валидация, x-user-id для разработки
- Валидация API через Zod
- Dockerfile и docker-compose.yml для production
- Тесты: vitest, unit-тесты domain, интеграционные тесты API
- CI: GitHub Actions с typecheck, test, build

### Changed
- Все маршруты API защищены Zod-схемами
- Уведомления имеют retry/backoff и идемпотентность

### Fixed
- FOREIGN KEY constraint в тестах через seed demo-user