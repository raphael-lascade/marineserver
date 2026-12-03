# marineserver

Daily German sea-story reels for Instagram **@marineblick**, made entirely on GitHub Actions (test, started 2026-12-03).

## Flow
1. **14:30 IST:** the Cloudflare worker `bot/` starts `.github/workflows/reel.yml` (mode `daily`). GitHub's own cron at
   14:37 is the backup.
2. **Build:** the workflow checks out the private engine repo `marineserver-kit` with a deploy key. Claude Code
   (headless, one `claude -p` per stage) then does the reel:
   - research, script and fact-check;
   - Microsoft voice `de-DE-ChristophNeural`;
   - an SVG film rendered in headless Chromium, sound and ffmpeg;
   - review.
3. **Preview:** it goes to the Telegram bot with 👍 / ✏️. The reel folder is kept as the run's artifact `reel-<slug>`
   for 30 days.
4. **👍:** the worker starts mode `approve`, which uploads the reel to the Posting Hub (`mr-de`). postman posts it at
   23:30 IST.
5. **Changes:** a text reply to the buttons message starts mode `fix` with those notes, and a new preview follows.

## Notes
- Logs are uploaded encrypted, because this repo is public.
- `bench/` is the first speed test of the runner.

Secrets live only in GitHub Actions secrets and Cloudflare worker secrets. Never commit tokens, keys or personal data.
