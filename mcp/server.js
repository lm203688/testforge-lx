#!/usr/bin/env node
/**
 * TestForge — MCP server `generate-tests`.
 *
 * A dependency-free JSON-RPC 2.0 server over stdio that exposes the local test
 * generator to platform AI clients (Copilot, Claude Code, any MCP client).
 * Everything runs on the machine; source text is read locally. AI generation
 * Requires your own API key (bring your own key) — the key is passed per call
 * and is never stored here. We do not proxy, resell or store requests.
 *
 * Tools:
 *   - generate_tests : filePath + optional framework + apiKey
 *                      -> { testFile, content, source }
 *     Requires your own API key for AI-written tests; without a key a local
 *     skeleton is returned so you can still get started offline.
 *
 * Example MCP config:
 *   { "mcpServers": { "generate-tests": {
 *       "command": "node", "args": ["C:/path/to/testforge/mcp/server.js"] } } }
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { testFileName, buildSkeleton, readSource, promptFor } = require('../lib/testgen');
const { ask } = require('../lib/ai');

const SERVER_INFO = { name: 'generate-tests', version: '1.0.0' };
const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'generate_tests',
    description: 'Generate unit tests for a source file. Requires your own API key for AI-written tests; without a key a local skeleton is returned. Reads the file locally; source text is sent only to the provider you configure.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Absolute path to the source file.' },
        framework: { type: 'string', description: 'node, vitest or jest. Defaults to node.' },
        apiKey: { type: 'string', description: 'Your own provider API key (Gemini). Not stored.' }
      },
      required: ['filePath']
    }
  }
];

function readStream(stream, onLine) {
  let buf = '';
  stream.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) onLine(line);
    }
  });
}

async function callTool(name, args) {
  args = args || {};
  if (name === 'generate_tests') {
    const filePath = String(args.filePath || '').trim();
    if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return { content: [{ type: 'text', text: 'Error: filePath is not an existing file.' }], isError: true };
    }
    const framework = String(args.framework || 'node');
    const apiKey = String(args.apiKey || '').trim();
    const source = fs.readFileSync(filePath, 'utf8');
    const target = testFileName(filePath);
    let content;
    if (apiKey) {
      const r = await ask(apiKey, promptFor(filePath, framework, source, 'generate'), '');
      if (!r.ok) {
        return { content: [{ type: 'text', text: 'AI generation failed: ' + r.error + ' (a local skeleton is provided below instead.)\n\n' + buildSkeleton(filePath, framework) }], isError: false };
      }
      content = r.text;
    } else {
      content = buildSkeleton(filePath, framework);
    }
    return { content: [{ type: 'text', text: 'testFile: ' + target + '\n\n' + content }] };
  }
  return { content: [{ type: 'text', text: 'Unknown tool: ' + name }], isError: true };
}

function handleRequest(msg) {
  const { id, method, params } = msg || {};
  if (method === 'initialize') {
    return { jsonrpc: '2.0', id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO } };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    const name = params && params.name;
    const args = params && params.arguments;
    return callTool(name, args).then((res) => ({ jsonrpc: '2.0', id, result: res }))
      .catch((e) => ({ jsonrpc: '2.0', id, error: { code: -32603, message: String(e.message || e) } }));
  }
  if (method === 'notifications/initialized') return null;
  if (method) return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
  return null;
}

readStream(process.stdin, (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch (e) { return; }
  const res = handleRequest(msg);
  if (res) process.stdout.write(JSON.stringify(res) + '\n');
});

process.stdin.on('end', () => process.exit(0));
