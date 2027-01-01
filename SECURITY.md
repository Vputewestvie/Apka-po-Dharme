# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.x`   | Yes       |
| `< 1.0` | No        |

## Security Architecture Highlights

- **Telegram `initData` verification:** strict HMAC-SHA256 validation with `hex64` format checks and constant-time comparison (`timingSafeEqual`).
- **Webhook verification:** Telegram webhook requests are validated using `TELEGRAM_WEBHOOK_SECRET`.
- **Internal service isolation:** bot-to-API notification calls require a dedicated `INTERNAL_API_TOKEN`.
- **Development auth guard:** `ALLOW_DEV_AUTH=1` and `VITE_DEV_USER_ID` are strictly for local development and must never be enabled in production.
- **Input validation:** API routes validate request payloads with Zod schemas.
- **Secrets management:** production secrets are configured via `wrangler secret put` or runtime environment variables and are excluded from git via `.gitignore`.

## Reporting a Vulnerability

If you discover a security issue in `Apka-po-Dharme`, please report it privately instead of opening a public issue:

1. **GitHub Security Advisories:** open a private advisory at [Security Advisories](https://github.com/Vputewestvie/Apka-po-Dharme/security/advisories/new).
2. **Email:** send details to `vputewestvie@gmail.com` with the subject `[Security] Apka-po-Dharme: <short summary>`.

Please include:
- A clear description of the vulnerability and potential impact.
- Steps to reproduce or a minimal proof of concept.
- Any suggested fix, if available.

We aim to acknowledge reports within 72 hours and coordinate a fix before public disclosure.
