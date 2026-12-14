# Multi-agent code workspace

A browser workspace where LLM agents with software roles (orchestrator, frontend, backend, architect, tester) write code into a shared editor instead of pasting it into a chat. A human approves or rejects each edit. I built it in summer 2025, as a follow-up to [Research council](https://github.com/miaa-T/LLMsChat).

## What it does

- **Shared editor.** A Monaco multi-file editor with a file explorer. Agents' proposals arrive as edits that you approve or reject, and each one is tagged with the role that wrote it.
- **Version control in the browser.** isomorphic-git keeps a branch per agent, plus commit history, diffs and push to GitHub through Octokit.
- **Test generation.** The tester agent writes Vitest tests for the current code. The server runs them and shows the results next to the code.
- **Tasks.** The orchestrator breaks a request into tasks and assigns them to roles. You can also create tasks from the chat.

## Stack

React and TypeScript (Vite, Tailwind, Monaco), isomorphic-git and BrowserFS, Node and Express, Anthropic API, Vitest.

## Running it

```bash
npm install && (cd server && npm install)
node server/index.js     # API on :5001
npm run dev              # client
npm test                 # unit tests with coverage
```

Paste an Anthropic API key in the app when prompted.

## Limitations

- The test runner shells out to `npx vitest`, so run it locally only.
- It's a prototype. Agents can still propose code that conflicts across files, and the orchestration is prompt-based rather than planned.

The design notes are in [TECHNICAL_GUIDE.md](TECHNICAL_GUIDE.md).
