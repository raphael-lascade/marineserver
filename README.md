# marineserver

Daily German sea-story reels for Instagram **@marineblick**, made entirely on GitHub Actions (test, started 2026-12-03).

Planned flow:

1. A Cloudflare clock starts the daily workflow on time.
2. Claude Code (headless) researches one German/European sea topic, writes the script, and builds the reel.
3. The voice is Microsoft `de-DE-ChristophNeural` (edge-tts). The reel is rendered with headless Chromium and ffmpeg.
4. The preview goes to the Telegram bot for approval. 👍 starts the posting run, which queues the reel on the Posting Hub (account `mr-de`).

Secrets live only in GitHub Actions secrets. Never commit tokens, keys or personal data.
