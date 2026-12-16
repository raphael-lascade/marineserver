// marineserver-bot (Cloudflare Worker): the clock and the Telegram buttons for the German reels.
//  - cron 09:00 UTC (14:30 IST): starts the "german reel" workflow (mode daily); 09:20 UTC retries if it didn't start.
//  - Telegram webhook (POST /tg, checked with TG_SECRET): only the user's chat (TG_CHAT) counts.
//      👍 ok:<run>:<slug>   → removes the buttons, starts mode approve (Posting Hub mr-de)
//      ✏️ fix:<run>:<slug>  → asks for the notes as a reply to that message
//      a text reply to a message that ends "run <id> · <slug>" → starts mode fix with the text as notes
// Secrets (wrangler secret put): GH_TOKEN (fine-grained PAT, marineserver only, Actions read/write), TG_TOKEN, TG_CHAT,
// TG_SECRET (random; also given to Telegram setWebhook). Var: REPO.
const WF = 'reel.yml';

async function dispatch(env, inputs) {
  const r = await fetch(`https://api.github.com/repos/${env.REPO}/actions/workflows/${WF}/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'marineserver-bot' },
    body: JSON.stringify({ ref: 'main', inputs }),
  });
  if (r.status !== 204) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

async function startedToday(env) {
  const day = new Date().toISOString().slice(0, 10);
  const r = await fetch(`https://api.github.com/repos/${env.REPO}/actions/workflows/${WF}/runs?created=%3E%3D${day}&per_page=50`, {
    headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'marineserver-bot' },
  });
  if (!r.ok) throw new Error(`GitHub ${r.status} while checking today's runs`);
  return (await r.json()).workflow_runs.some((w) => w.display_title === 'german reel (daily)' && w.event === 'workflow_dispatch');   // a late backup cron that skipped also shows as a run
}

async function tg(env, method, body) {
  return fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}
const say = (env, text, extra = {}) => tg(env, 'sendMessage', { chat_id: env.TG_CHAT, text, ...extra });

async function onUpdate(env, u) {
  const cb = u.callback_query;
  if (cb) {
    if (String(cb.message?.chat?.id) !== String(env.TG_CHAT)) return;
    await tg(env, 'answerCallbackQuery', { callback_query_id: cb.id });
    const m = /^(ok|fix):(\d+):([a-z0-9]+-de)$/.exec(cb.data || '');
    if (!m) return;
    const [, act, run, slug] = m;
    if (act === 'ok') {
      await tg(env, 'editMessageReplyMarkup', { chat_id: env.TG_CHAT, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
      await dispatch(env, { mode: 'approve', run_id: run, slug });
      await say(env, `👍 ${slug}: queuing it on the Posting Hub (about 2 min).`);
    } else {
      await say(env, `✏️ ${slug}: reply to the message with the buttons and write your changes there.`,
        { reply_parameters: { message_id: cb.message.message_id, allow_sending_without_reply: true } });
    }
    return;
  }
  const msg = u.message;
  if (!msg || String(msg.chat?.id) !== String(env.TG_CHAT) || !msg.text) return;
  const ref = /run (\d+) · ([a-z0-9]+-de)\s*$/.exec(msg.reply_to_message?.text || '');
  if (!ref) {
    if (!msg.text.startsWith('/')) await say(env, 'To change a reel, reply to its message with the 👍 / ✏️ buttons.');
    return;
  }
  await dispatch(env, { mode: 'fix', run_id: ref[1], slug: ref[2], notes: msg.text.slice(0, 3000) });
  await say(env, `✏️ ${ref[2]}: got it. Applying your notes; the new preview comes in about 30–90 min.`);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/tg') return new Response('ok');
    if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.TG_SECRET) return new Response('no', { status: 403 });
    const u = await req.json();
    ctx.waitUntil(onUpdate(env, u).catch((e) => say(env, `⚠️ marineserver bot: ${e.message}`)));
    return new Response('ok');
  },
  async scheduled(ev, env, ctx) {   // 09:00 UTC starts the reel; 09:20 UTC starts it only if today's hasn't started
    ctx.waitUntil((async () => {
      if (ev.cron !== '0 9 * * *' && await startedToday(env)) return;
      await dispatch(env, { mode: 'daily' });
    })().catch((e) => say(env, `⚠️ The daily German reel didn't start: ${e.message}`)));
  },
};
