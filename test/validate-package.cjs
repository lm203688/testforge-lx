'use strict';
/* vsce-equivalent package validation. Run: node test/validate-package.cjs */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const fail = [];
const ok = (n) => console.log('OK ' + n);
const bad = (n, e) => { console.log('FAIL ' + n + (e ? ' \u2014 ' + e : '')); fail.push(n); };

['name', 'displayName', 'description', 'version', 'publisher', 'license', 'engines', 'main', 'categories'].forEach((k) => {
  if (pkg[k] == null) bad('pkg.' + k, 'missing');
});
if (!pkg.version || !/^\d+\.\d+\.\d+$/.test(pkg.version)) bad('pkg.version', 'not semver');
if (!pkg.engines || !pkg.engines.vscode) bad('pkg.engines.vscode', 'missing');
if (!fs.existsSync(path.join(root, pkg.main))) bad('pkg.main exists', pkg.main);
if (!fs.existsSync(path.join(root, 'README.md'))) bad('README.md', 'missing (vsce requires it)');
if (!fs.existsSync(path.join(root, 'LICENSE.md'))) bad('LICENSE.md', 'missing');
if (!pkg.contributes || !pkg.contributes.commands || !pkg.contributes.commands.length) bad('contributes.commands', 'missing');
if (!pkg.contributes.configuration || !pkg.contributes.configuration.properties) bad('contributes.configuration', 'missing');
if (fail.length === 0) ok('all package checks passed');
console.log('RESULT: ' + (fail.length ? fail.length + ' failed' : 'passed'));
process.exit(fail.length ? 1 : 0);
