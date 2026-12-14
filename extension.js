'use strict';

/**
 * TestForge — Unit Test Generator & Fixer (VS Code Extension)
 *
 * v1 (free):
 *   - Generate unit tests for the file you have open (your own key, or a
 *     local skeleton if no key is set)
 *   - Fix a failing test file (your own key)
 *   - "Set API key" for bring-your-own-key AI (stored in global state only)
 *   - MCP server (generate_tests) for platform AI clients
 *   - "Write MCP config" to drop a ready .mcp.json
 *
 * Pro (Phase 2, upcoming): license system is in place (activatePro verifies a
 * key); the buyout price is not created yet, so the upgrade command reports
 * The Pro price is a one-time Paddle buyout wired in lib/license.js.
 */

const vscode = require('vscode');
const { verifyLicense, readVerifyEndpoint, readBuyoutLink, isPro, savePro } = require('./lib/license');
const { getKey, setKey, takeQuota, ask, FREE_DAILY } = require('./lib/ai');
const { testFileName, buildSkeleton, readSource, promptFor } = require('./lib/testgen');

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('testforge.generate', async () => {
      const doc = vscode.window.activeTextEditor && vscode.window.activeTextEditor.document;
      if (!doc) {
        vscode.window.showInformationMessage('TestForge: open a source file first.');
        return;
      }
      const isProUser = isPro(context);
      const quota = await takeQuota(context, isProUser);
      if (!quota.ok) {
        vscode.window.showInformationMessage('TestForge: ' + quota.error);
        return;
      }
      const fw = vscode.workspace.getConfiguration('testforge').get('framework', 'node');
      const fileName = doc.fileName;
      const key = getKey(context);
      let content;
      if (key) {
        const r = await ask(key, promptFor(fileName, fw, readSource(doc), 'generate'), '');
        if (!r.ok) { vscode.window.showErrorMessage('TestForge: ' + r.error); return; }
        content = r.text;
      } else {
        content = buildSkeleton(fileName, fw);
        vscode.window.showInformationMessage('TestForge: no API key set \u2014 wrote a local skeleton. Run "TestForge: Set API key" for an AI-written version.');
      }
      const target = testFileName(fileName);
      const out = await vscode.workspace.openTextDocument({ language: langIdFor(fileName), content });
      await vscode.window.showTextDocument(out, { preview: false });
      vscode.window.showInformationMessage('TestForge: generated tests into ' + target + '.');
    }),

    vscode.commands.registerCommand('testforge.fix', async () => {
      const doc = vscode.window.activeTextEditor && vscode.window.activeTextEditor.document;
      if (!doc) {
        vscode.window.showInformationMessage('TestForge: open the failing test file first.');
        return;
      }
      const isProUser = isPro(context);
      const quota = await takeQuota(context, isProUser);
      if (!quota.ok) {
        vscode.window.showInformationMessage('TestForge: ' + quota.error);
        return;
      }
      const key = getKey(context);
      if (!key) {
        vscode.window.showInformationMessage('TestForge: set your API key first (TestForge: Set API key), then retry.');
        return;
      }
      const fw = vscode.workspace.getConfiguration('testforge').get('framework', 'node');
      const r = await ask(key, promptFor(doc.fileName, fw, readSource(doc), 'fix'), '');
      if (!r.ok) { vscode.window.showErrorMessage('TestForge: ' + r.error); return; }
      const out = await vscode.workspace.openTextDocument({ language: langIdFor(doc.fileName), content: r.text });
      await vscode.window.showTextDocument(out, { preview: false });
      vscode.window.showInformationMessage('TestForge: fix suggestions ready. Review and apply.');
    }),

    vscode.commands.registerCommand('testforge.setApiKey', async () => {
      const current = getKey(context);
      const k = await vscode.window.showInputBox({
        prompt: 'Paste your Gemini API key (stored in VS Code global state only; sent only to that provider)',
        value: current ? '••••••••' : '',
        ignoreFocusOut: true
      });
      if (!k || k === '••••••••') return;
      await setKey(context, k);
      vscode.window.showInformationMessage('TestForge: API key saved locally. It is sent only to the provider you configure.');
    }),

    vscode.commands.registerCommand('testforge.upgradeToPro', async () => {
      const link = readBuyoutLink((k, d) => vscode.workspace.getConfiguration('testforge').get(k, d));
      if (!link) {
        vscode.window.showInformationMessage('TestForge Pro is a one-time purchase. After checkout, run \"TestForge: Activate Pro\" and paste your license key.');
        return;
      }
      vscode.env.openExternal(vscode.Uri.parse(link));
      vscode.window.showInformationMessage('TestForge Pro is a one-time purchase. After checkout, run "TestForge: Activate Pro" and paste your license key.');
    }),

    vscode.commands.registerCommand('testforge.activatePro', async () => {
      if (isPro(context)) {
        vscode.window.showInformationMessage('TestForge Pro is already active.');
        return;
      }
      const key = await vscode.window.showInputBox({
        prompt: 'Paste your TestForge Pro license key',
        ignoreFocusOut: true
      });
      if (!key) return;
      const endpoint = readVerifyEndpoint((k, d) => vscode.workspace.getConfiguration('testforge').get(k, d));
      const res = await verifyLicense(endpoint, key);
      if (res.ok) {
        await savePro(context, key);
        vscode.window.showInformationMessage('TestForge Pro activated.');
      } else {
        vscode.window.showErrorMessage('TestForge: ' + res.error);
      }
    }),

    vscode.commands.registerCommand('testforge.writeMcpConfig', async () => {
      const ws = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
      if (!ws) {
        vscode.window.showInformationMessage('TestForge: open a folder first.');
        return;
      }
      const server = require('path').join(ws.uri.fsPath, '.mcp.json');
      const cfg = {
        mcpServers: {
          'testforge': {
            command: 'node',
            args: [require('path').join(__dirname, 'mcp', 'server.js')]
          }
        }
      };
      const fs = require('fs');
      try {
        fs.writeFileSync(server, JSON.stringify(cfg, null, 2) + '\n');
        vscode.window.showInformationMessage('TestForge: wrote .mcp.json \u2014 restart your MCP client to load it.');
      } catch (e) {
        vscode.window.showErrorMessage('TestForge: could not write .mcp.json \u2014 ' + String(e.message || e));
      }
    })
  );
}

function langIdFor(fileName) {
  const ext = require('path').extname(String(fileName || '')).toLowerCase();
  if (ext === '.py') return 'python';
  if (ext === '.ts' || ext === '.tsx') return 'typescript';
  if (ext === '.jsx' || ext === '.tsx') return 'javascriptreact';
  return 'javascript';
}

function deactivate() {}

module.exports = { activate, deactivate };
