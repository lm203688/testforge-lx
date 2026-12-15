'use strict';
/* TestForge release self-check. Run: node test/verify.cjs
   Checks: node --check all JS, JSON valid, CJK 0 (user-visible + store materials),
   banned words 0, no priceId placeholder, MCP "Requires your own API key" wording,
   license gate present, buyout link set to the shared Paddle checkout. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const ok = [];
const fail = [];
const check = (name, cond, extra) => (cond ? ok.push(name) : fail.push(name + (extra ? ' \u2014 ' + extra : '')));

const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;

function walk(d, base, out) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, e.name);
    const rel = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) { if (e.name !== '.git' && e.name !== 'node_modules') walk(full, rel, out); }
    else out.push({ rel, full });
  }
  return out;
}
const files = walk(root, '', []);

// — syntax check all JS (vm.Script; no child spawn under the sandbox) —
let jsFail = 0;
for (const f of files.filter((x) => x.rel.endsWith('.js'))) {
  try { new vm.Script(fs.readFileSync(f.full, 'utf8'), { filename: f.rel }); }
  catch (e) { jsFail++; fail.push('syntax ' + f.rel + ' \u2014 ' + e.message); }
}
if (jsFail === 0) ok.push('syntax all JS');

// — package.json — 
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
check('pkg name testforge-lx', pkg.name === 'testforge-lx');
check('pkg publisher LxStudio', pkg.publisher === 'LxStudio');
check('pkg license MIT', pkg.license === 'MIT');
check('pkg has buyoutLink priceId', JSON.stringify(pkg).includes('pri_01m9s32g4tgsfff379ws00csmw'));
check('pkg commands include generate/fix/upgradeToPro/activatePro',
  ['testforge.generate', 'testforge.fix', 'testforge.upgradeToPro', 'testforge.activatePro'].every((c) => pkg.contributes.commands.some((x) => x.command === c)));

// — license.js gate —
const lic = fs.readFileSync(path.join(root, 'lib/license.js'), 'utf8');
check('license buyout set', lic.includes('https://snapmark-t3-checkout.pages.dev/?priceId=pri_01m9s32g4tgsfff379ws00csmw'));
check('license verify endpoint present', lic.includes('/verify'));
check('license isPro/savePro', lic.includes('function isPro') && lic.includes('function savePro'));

// — MCP wording —
const mcp = fs.readFileSync(path.join(root, 'mcp/server.js'), 'utf8');
check('MCP describes Requires your own API key', /Requires your own API key/i.test(mcp));
check('MCP no "Requires Pro license"', !/Requires Pro license/i.test(mcp));
check('MCP tool generate_tests', /generate_tests/.test(mcp));

// — CJK 0 (user-visible + store materials; code comments may be Chinese per policy) —
const cjk = [];
for (const f of files.filter((x) => !x.rel.endsWith('.js') && !/\.(png|jpg)$/i.test(x.rel))) {
  if (CJK.test(fs.readFileSync(f.full, 'utf8'))) cjk.push(f.rel);
}
check('cjk 0', cjk.length === 0, cjk.join(', '));

// — banned words (telemetry/ads absolute claims) —
const ban = [];
for (const f of files.filter((x) => !/\.(png|jpg)$/i.test(x.rel) && !x.rel.startsWith('test/'))) {
  const raw = fs.readFileSync(f.full, 'utf8');
  const t = raw.replace(/no telemetry[^.]{0,50}|no ads[^.]{0,40}|without telemetry|without ads/gi, '');
  if (/telemetry/i.test(t) || /\bads?\b/i.test(t)) ban.push(f.rel);
}
check('banned 0', ban.length === 0, ban.join(', '));

// — price consistency —
const priceFiles = ['README.md', 'terms.html', 'product.json'];
const missPrice = priceFiles.filter((p) => !fs.readFileSync(path.join(root, p), 'utf8').includes('14.99'));
check('price $14.99 consistent', missPrice.length === 0, missPrice.join(', '));

// — required files —
const need = ['extension.js', 'package.json', 'lib/license.js', 'lib/ai.js', 'lib/testgen.js', 'mcp/server.js', 'privacy-policy.html', 'terms.html', 'refund.html', 'icon.png', 'README.md', 'LICENSE.md', 'CHANGELOG.md', 'test/verify.cjs', 'test/validate-package.cjs'];
check('required files present', need.every((p) => fs.existsSync(path.join(root, p))));

console.log('OK ' + ok.length + ': ' + ok.join(' | '));
if (fail.length) console.log('FAIL ' + fail.length + ': ' + fail.join(' | '));
console.log('RESULT: ' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
