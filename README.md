# 🧩 Multi-Agent Collaborative Code Experimentation Platform

## Overview

This project integrates a collaborative code editing environment into the experimentation phase of an LM Chat platform. It enables structured, multi-role collaboration between AI agents (Frontend Developer, Backend Developer, Architect, Tester, Summary Agent) and human users, focusing on modular, testable, and traceable code contributions.

## Features

### 1. Editor Integration
- Browser-based editor (Monaco Editor or VS Code Web).
- Real-time collaborative editing.
- Multi-language support (initial focus: Python, JavaScript).
- Syntax highlighting, auto-completion, linting.
- File tab management for multi-file projects.
- Optional split view for version comparison.

### 2. Role-Based Editing
- Code changes are color-coded or annotated per agent/role.
- AI agent names can be tagged near code blocks (read-only).
- Agents are guided/restricted in file modifications based on assigned tasks.

### 3. Chat + Editor Synchronization
- Chat and code editor appear side-by-side or in a toggle layout.
- AI agent code proposals are injected directly into the editor.
- Chat history logs context/reason for code changes and links to editor updates.

### 4. Human Control Interface
- Approve/reject suggested edits.
- Assign tasks to roles via UI controls.
- Pin/save file versions.
- Switch between collaboration rounds/phases.

### 5. Code Versioning / Snapshots
- Automatic snapshots at major discussion rounds.
- Rollback and diff view between versions.
- Timestamped edits.

### 6. Benchmarking Integration
- Benchmarking module can be plugged in or exported for test runs.
- Results stored alongside code solutions.
- Benchmark logic runs post-iteration.

## Technical Stack

| Component      | Tech / Tool Suggestion           |
| -------------- | ------------------------------- |
| Code Editor    | Monaco Editor / VS Code Web      |
| Backend        | Node.js, FastAPI, or Flask       |
| Real-time Sync | Socket.IO, Yjs, or Firestore     |
| Chat System    | Custom UI / OpenAI LLM backend   |
| Storage        | Firebase, PostgreSQL, MongoDB    |
| Auth           | Simple session-based system      |

## Workflow

1. **Orchestrator** assigns tasks to agents.
2. **Agents** propose code, injected into the shared editor.
3. **Human user** observes, comments, or redirects.
4. **Final code** is tested/benchmarked.
5. **Summary agent** documents contributions, trade-offs, and next steps.

## API Endpoints

- `/api/chat`: Handles all Anthropic and persona-based calls.
- `/api/health`: Health check endpoint.
- `/api/test/anthropic`: Anthropic API test endpoint.
- GitHub integration for repo content retrieval.

## Persona System Prompts

- **Orchestrator**: Manages workflow, assigns tasks, and synchronizes agents.
- **Frontend Developer**: Implements UI, layouts, and client-side logic.
- **Backend Developer**: Builds server-side logic, APIs, and data handling.
- **Architect**: Defines software structure, design patterns, and modularity.
- **Tester**: Writes and validates tests, reviews code for edge cases.
- **Summary Agent**: Documents contributions and summarizes code changes.

## Objectives

- Prevent messy code sharing via chat-only interactions.
- Encourage modular, testable, and traceable code contributions.
- Simulate realistic multi-role collaboration.
- Support benchmarking and iteration.

## Deliverables

- Working prototype of chat+editor interface.
- Role-based editing and annotation system.
- API/plugin for benchmarking/test integration.
- Basic authentication and access control.
- Setup and deployment documentation.

---

For more details, see `README.md` and review the backend logic in `server/index.