# TestForge — Unit Test Generator & Fixer

TestForge generates and fixes unit tests for the files in your workspace, using your own AI key (bring your own key). It reads the file you open locally and, with a key, asks the provider you configure for a focused test — without us ever seeing it. MCP-callable.

- **Free**: up to 5 AI calls per day (a local skeleton is written even without a key).
- **Pro** ($14.99, one-time buyout): unlimited AI, batch fixing and CI suggestions. *Pro is a one-time Paddle purchase; the upgrade command opens checkout and you activate the license you receive.*

## Features
- **Generate Unit Tests**: with an API key set, write focused tests for the open file; without a key, write a local, dependency-free skeleton you can run immediately.
- **Fix Failing Tests**: paste the failing test output and get a focused fix suggestion.
- **Set API key**: bring-your-own-key (stored in VS Code global state only).
- **MCP server** (`generate-tests` → `generate_tests` tool) for platform AI clients. *Requires your own API key* for AI-written tests.
- **Write MCP config**: drop a ready `.mcp.json` for your workspace.

## Privacy (local-first + BYOK)
- Local-first: the source text and your settings stay on your machine (VS Code global state). No servers, no account, no telemetry.
- AI goes directly from your machine to the provider you configure with your own key. We are not in the middle; we do not proxy, resell, cache or store your requests, and your key never leaves your device.

## Scope of v1
- No cloud paid model of ours, no CI service. Test generation is based on the workspace files you choose, read locally.

## License
Source code MIT-licensed. See `LICENSE.md`.

## Build
- `extension.js` (VS Code) + `lib/` (license, AI, testgen) + `mcp/server.js` (JSON-RPC stdio).
- Package with `vsce` (vsce package); the `.vscodeignore` keeps the package lean.
