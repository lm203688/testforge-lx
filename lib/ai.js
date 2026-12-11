'use strict';

/**
 * TestForge — bring-your-own-key AI helper.
 *
 * AI calls go straight from your machine to the provider you configure (Google
 * Gemini). We never proxy, relay, resell or store the request; the key lives
 * only in VS Code global state and is sent only to that provider.
 *
 * Free plan: up to 5 AI calls per day (soft limit, stored locally).
 * Pro: no daily limit (buyout price not created yet — upgrade reports coming soon).
 */

const KEY_STATE = 'testforge_ai_key';
const DAILY_STATE = 'testforge_daily';
const FREE_DAILY = 5;

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

function getKey(context) {
  return String(context.globalState.get(KEY_STATE, '') || '').trim();
}

async function setKey(context, value) {
  return context.globalState.update(KEY_STATE, String(value || '').trim());
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function readDaily(context) {
  const d = context.globalState.get(DAILY_STATE) || {};
  if (!d.date || d.date !== today()) return { date: today(), count: 0 };
  return d;
}

async function bumpDaily(context) {
  const c = readDaily(context);
  return context.globalState.update(DAILY_STATE, { date: c.date, count: (c.count || 0) + 1 });
}

async function takeQuota(context, isPro) {
  if (isPro) return { ok: true, left: Infinity };
  const c = readDaily(context);
  if (c.count >= FREE_DAILY) {
    return {
      ok: false,
      error: 'Daily AI limit reached (' + FREE_DAILY + ' per day). TestForge Pro removes the limit \u2014 coming soon.'
    };
  }
  await bumpDaily(context);
  return { ok: true, left: Math.max(0, FREE_DAILY - c.count - 1) };
}

/**
 * Send one prompt to the provider the user configured with their own key.
 * Returns { ok, text | error }.
 */
async function ask(key, prompt, text) {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'No API key. Run "TestForge: Set API key" first.' };
  try {
    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': k },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt + '\n\n' + String(text).slice(0, 12000) }] }],
        generationConfig: { temperature: 0.2 }
      })
    });
    if (!res.ok) {
      let msg = 'Request failed (HTTP ' + res.status + ').';
      try { const b = await res.json(); msg = (b && b.error && b.error.message) || msg; } catch (e) {}
      return { ok: false, error: msg };
    }
    const body = await res.json();
    const out = (body && body.candidates && body.candidates[0] && body.candidates[0].content && body.candidates[0].content.parts || [])
      .map((p) => p.text || '').join('');
    return { ok: true, text: out };
  } catch (e) {
    return { ok: false, error: 'Could not reach the provider: ' + String(e.message || e) };
  }
}

module.exports = {
  KEY_STATE, DAILY_STATE, FREE_DAILY, GEMINI_URL,
  getKey, setKey, readDaily, bumpDaily, takeQuota, ask
};
