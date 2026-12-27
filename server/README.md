# The little server behind "Explain"
Cloudflare Pages (free), project `nightstand-ai`: https://nightstand-ai.pages.dev. It holds the Gemini key, so the app never does.
- `functions/api/session.js`: the app's Drive connection (only its own hidden folder) -> a session of its own for 180 days.
- `functions/api/explain.js`: the passage + what the app knows about the book -> Gemini's answer, as it is written.
- Database `nightstand` (`schema.sql`): only how often a person (a scrambled number, no name or e-mail) asked today. Passages are never stored or logged.
- Secrets (never in this folder): `GEMINI_KEY`, `SESSION_SECRET`.
Tests: `node test.mjs`. Online: `wrangler pages deploy public --project-name nightstand-ai --branch main` from this folder.
