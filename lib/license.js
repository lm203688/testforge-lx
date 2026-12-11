'use strict';

/**
 * TestForge — Pro licensing (same pattern as the other LxStudio extensions).
 *
 * A license key is verified against the shared license Worker over POST /verify;
 * on success the key is stored in VS Code global state. No telemetry, no other
 * network call.
 *
 * Buyout link: NOT CONFIGURED IN THIS RELEASE. The TestForge Paddle price has
 * not been created yet, so the upgrade command reports "coming soon" and no
 * priceId is embedded anywhere in the extension. Wiring is a one-line change
 * (set the shared checkout link with the TestForge priceId) once the product
 * exists.
 */

const DEFAULT_VERIFY_ENDPOINT = 'https://snapmark-license.463102527.workers.dev/verify';
const DEFAULT_BUYOUT_LINK = '';

async function verifyLicense(endpoint, license) {
  const url = (endpoint || DEFAULT_VERIFY_ENDPOINT).trim();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license })
    });
    if (!res.ok) return { ok: false, error: 'License service returned ' + res.status };
    const data = await res.json().catch(() => ({}));
    if (data.valid) return { ok: true, plan: data.plan, billing: data.billing };
    return { ok: false, error: data.error || 'Invalid license key.' };
  } catch (e) {
    return { ok: false, error: 'Could not reach license service: ' + String(e.message || e) };
  }
}

function readVerifyEndpoint(get) {
  const v = get ? get('verifyEndpoint', DEFAULT_VERIFY_ENDPOINT) : DEFAULT_VERIFY_ENDPOINT;
  return (v === undefined || v === null || v === '') ? DEFAULT_VERIFY_ENDPOINT : String(v).trim();
}

function readBuyoutLink(get) {
  const v = get ? get('buyoutLink', DEFAULT_BUYOUT_LINK) : DEFAULT_BUYOUT_LINK;
  return (v === undefined || v === null || v === '') ? DEFAULT_BUYOUT_LINK : String(v).trim();
}

function isPro(context) {
  return Boolean(context.globalState.get('testforge_pro', false));
}

function savePro(context, license) {
  return Promise.all([
    context.globalState.update('testforge_pro', true),
    context.globalState.update('testforge_license', String(license || '').trim())
  ]);
}

module.exports = {
  verifyLicense, readVerifyEndpoint, readBuyoutLink, isPro, savePro,
  DEFAULT_VERIFY_ENDPOINT, DEFAULT_BUYOUT_LINK
};
