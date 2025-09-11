# Multi-Agent Collaborative Code Experimentation Platform
## Comprehensive Technical Guide & Developer Reference

### Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture Deep Dive](#architecture-deep-dive)
3. [Core Components Reference](#core-components-reference)
4. [Data Flow & State Management](#data-flow--state-management)
5. [AI Agent System](#ai-agent-system)
6. [File System Management](#file-system-management)
7. [Version Control Integration](#version-control-integration)
8. [Testing Framework](#testing-framework)
9. [API Integration](#api-integration)
10. [Development Workflow](#development-workflow)
11. [Deployment & Configuration](#deployment--configuration)
12. [Performance Optimization](#performance-optimization)
13. [Security Implementation](#security-implementation)
14. [Troubleshooting Guide](#troubleshooting-guide)
15. [Code Examples & Patterns](#code-examples--patterns)
16. [Future Enhancements](#future-enhancements)

---

## Project Overview

### Purpose & Vision
The Multi-Agent Collaborative Code Experimentation Platform is a sophisticated web-based development environment that enables structured collaboration between AI agents and human developers. It integrates real-time code editing, version control, testing, and multi-role AI assistance into a unified platform designed for experimental software development and rapid prototyping.

### Core Philosophy
- **Agent-Driven Development**: AI agents with specialized roles collaborate on code creation
- **Instant Feedback Loops**: Real-time code execution and preview capabilities
- **Version Control Integration**: Git-based workflow with branch management per agent
- **Quality Assurance**: Automated testing and code quality validation
- **Human Oversight**: Human developers maintain control over all AI suggestions

### Key Features
- **Multi-Agent AI System**: 5 specialized AI agents (Orchestrator, Frontend Dev, Backend Dev, Architect, Tester)
- **Real-time Code Collaboration**: Monaco Editor with live editing and change tracking
- **Integrated Version Control**: Git operations with GitHub integration using isomorphic-git
- **Automated Testing**: Test generation and execution with structured results using Vitest
- **Task Management**: FIFO task queue with role-based assignment and execution tracking
- **File System Management**: Virtual file system with dependency tracking using BrowserFS
- **Code Preview System**: Live preview for HTML/React components with iframe sandboxing

### Technology Stack Deep Dive
```
Frontend Architecture:
├── React 19.1.1 + TypeScript 5.5.3
│   ├── Component Architecture: Functional components with hooks
│   ├── State Management: Custom hooks + React state
│   └── Type Safety: Comprehensive TypeScript interfaces
├── Monaco Editor 4.7.0 (VS Code editor engine)
│   ├── Language Support: JavaScript, TypeScript, JSX, TSX, CSS, HTML, JSON, Markdown
│   ├── Features: Syntax highlighting, auto-completion, error detection
│   └── Customization: Custom themes, decorations for AI edits
├── Tailwind CSS 3.4.1
│   ├── Design System: Consistent spacing (8px grid), color ramps
│   ├── Responsive Design: Mobile-first approach with breakpoints
│   └── Component Styling: Utility-first CSS with custom components
├── Vite 5.4.19 (Build tooling)
│   ├── Development: Hot module replacement, fast refresh
│   ├── Build: Optimized production builds with code splitting
│   └── Configuration: Custom aliases for browser polyfills
├── Vitest 1.6.1 (Testing framework)
│   ├── Test Runner: Fast, Vite-native test execution
│   ├── Coverage: V8 coverage reporting
│   └── Mocking: Comprehensive mocking capabilities
└── Lucide React 0.344.0 (Icon system)
    ├── Consistency: Unified icon design language
    ├── Performance: Tree-shakable icon imports
    └── Accessibility: Built-in ARIA labels

Backend Services:
├── Node.js + Express 5.1.0
│   ├── API Routes: RESTful endpoints for file operations, testing, Git proxy
│   ├── Middleware: CORS handling, JSON parsing, error handling
│   └── Proxy Services: GitHub API proxy for CORS bypass
├── Anthropic Claude API Integration
│   ├── Model: Claude-3-Haiku-20240307 for fast responses
│   ├── Persona System: Role-specific system prompts for each agent
│   └── Error Handling: Comprehensive retry logic and fallback mechanisms
├── GitHub API Integration
│   ├── Repository Management: Creation, branch management, file operations
│   ├── Authentication: Personal Access Token based
│   └── CORS Handling: Server-side proxy for browser limitations
└── File System Proxy
    ├── Virtual FS Operations: BrowserFS backend operations
    ├── CORS Handling: Cross-origin file system access
    └── Validation: File operation validation and sanitization

Browser Technologies:
├── BrowserFS 1.4.3 (Virtual file system)
│   ├── Backend: IndexedDB for persistent storage
│   ├── API: Node.js-compatible fs API in browser
│   └── Performance: Caching layer for frequent operations
├── Isomorphic-git 1.32.3 (Git operations)
│   ├── Pure JavaScript: No native dependencies
│   ├── HTTP Transport: Web-compatible Git protocol
│   └── Authentication: Token-based GitHub integration
├── IndexedDB (Persistent storage)
│   ├── File Content: Virtual file system persistence
│   ├── Git Repository: Git object storage
│   └── Configuration: User preferences and API keys
└── Web Workers (Background processing)
    ├── File Operations: Non-blocking file system operations
    ├── Git Operations: Background Git command execution
    └── AI Processing: Asynchronous AI response handling
```

---

## Architecture Deep Dive

### High-Level System Architecture
```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           Frontend Application (React)                          │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Code Editor   │   Chat Interface │    Agent Panel  │    Version Control      │
│   (Monaco)      │   (Messages)     │    (Tasks)      │    (Git Integration)    │
│                 │                  │                 │                         │
│ • File tabs     │ • Message list   │ • Agent cards   │ • Branch management     │
│ • Syntax HL     │ • Edit approvals │ • Task queue    │ • Commit operations     │
│ • Live preview  │ • AI responses   │ • Role mgmt     │ • Push operations       │
│ • Error detect  │ • User input     │ • Execution     │ • Snapshot system       │
├─────────────────┼─────────────────┼─────────────────┼─────────────────────────┤
│   File Explorer │   Test Panel     │    Config Panel │    Debug Console        │
│   (Virtual FS)  │   (Results)      │    (API Keys)   │    (Logs & Metrics)     │
│                 │                  │                 │                         │
│ • Tree view     │ • Test results   │ • LLM config    │ • Performance metrics   │
│ • CRUD ops      │ • Coverage data  │ • GitHub setup  │ • Error tracking        │
│ • Search        │ • Metrics        │ • Preferences   │ • Debug information     │
│ • Dependencies  │ • Generation     │ • Validation    │ • System status         │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                      │
                              ┌───────▼───────┐
                              │   API Layer   │
                              │               │
                              │ • HTTP client │
                              │ • Error hdlg  │
                              │ • Retry logic │
                              │ • Caching     │
                              └───────┬───────┘
                                      │
┌─────────────────────────────────────▼─────────────────────────────────────────┐
│                           Backend Services (Node.js)                          │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Anthropic     │   GitHub API    │   File System   │    Test Execution       │
│   Integration   │   Integration   │   Proxy         │    Service              │
│                 │                 │                 │                         │
│ • Claude API    │ • Repo mgmt     │ • CORS bypass   │ • Vitest integration    │
│ • Persona sys   │ • Branch ops    │ • File ops      │ • Result parsing        │
│ • Response proc │ • Auth handling │ • Validation    │ • Metrics collection    │
│ • Error retry   │ • Rate limiting │ • Path sanit    │ • Coverage analysis     │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
                                      │
┌─────────────────────────────────────▼─────────────────────────────────────────┐
│                           External Services                                    │
├─────────────────┬─────────────────┬─────────────────┬─────────────────────────┤
│   Claude API    │   GitHub API    │   CDN Resources │    Browser APIs         │
│   (AI Agents)   │   (Git Ops)     │   (Dependencies)│    (Storage & Crypto)   │
│                 │                 │                 │                         │
│ • Text gen      │ • Repository    │ • React libs    │ • IndexedDB             │
│ • Code analysis │ • File mgmt     │ • Monaco editor │ • SubtleCrypto          │
│ • Task creation │ • Branch mgmt   │ • Babel trans   │ • Web Workers           │
│ • Quality check │ • Auth & perms  │ • Polyfills     │ • Service Workers       │
└─────────────────┴─────────────────┴─────────────────┴─────────────────────────┘
```

### Component Hierarchy & Relationships
```
App.tsx (Root Application Controller)
├── ApiKeyModal.tsx (Initial LLM configuration)
├── GitHubRepoInitPanel.tsx (Repository setup & GitHub integration)
├── Header (Navigation, status indicators, global actions)
├── Main Content Area (Primary workspace)
│   ├── MultiFileEditor.tsx (Code editing & preview)
│   │   ├── File Tabs (Multi-file navigation)
│   │   ├── Monaco Editor (Code editing engine)
│   │   │   ├── Language Services (TypeScript, JavaScript, etc.)
│   │   │   ├── Custom Themes (Collaboration theme)
│   │   │   ├── Edit Decorations (AI suggestion highlighting)
│   │   │   └── Error Markers (Syntax error indicators)
│   │   ├── Preview System (Live code execution)
│   │   │   ├── React Component Renderer (JSX/TSX execution)
│   │   │   ├── DOM Manipulation Preview (HTML/JS execution)
│   │   │   ├── Iframe Sandboxing (Secure code execution)
│   │   │   └── Error Boundary (Execution error handling)
│   │   ├── TestResultsPanel.tsx (Test execution results)
│   │   │   ├── Summary View (Pass/fail statistics)
│   │   │   ├── Detailed View (Individual test results)
│   │   │   ├── Raw Output View (Console logs)
│   │   │   └── Metrics Display (Performance data)
│   │   └── EditApprovalModal.tsx (AI edit review interface)
│   │       ├── Code Diff Display (Before/after comparison)
│   │       ├── Agent Information (Who made the suggestion)
│   │       ├── Approval Actions (Approve/reject/comment)
│   │       └── Branch Operations (Push to agent branch)
│   ├── ChatInterface.tsx (AI communication hub)
│   │   ├── Message Display (Conversation history)
│   │   │   ├── Agent Messages (AI responses with role indicators)
│   │   │   ├── User Messages (Human input)
│   │   │   ├── System Messages (Status updates)
│   │   │   └── Edit Proposals (Code suggestion links)
│   │   ├── Input System (Message composition)
│   │   │   ├── Text Input (Message typing)
│   │   │   ├── Send Button (Message submission)
│   │   │   └── Auto-complete (Command suggestions)
│   │   └── Edit Review Interface (Inline edit approval)
│   │       ├── Approve/Reject Buttons (Quick actions)
│   │       ├── Edit Preview (Code change display)
│   │       └── Agent Context (Who suggested what)
│   └── AgentPanel.tsx (AI agent management)
│       ├── Agent Cards (Individual agent status)
│       │   ├── Agent Avatar (Visual identification)
│       │   ├── Role Indicator (Frontend/Backend/etc.)
│       │   ├── Activity Status (Active/idle indicators)
│       │   └── Quick Actions (Manual trigger, version control)
│       ├── Task Management (Work queue system)
│       │   ├── Task Creation Form (Manual task creation)
│       │   ├── Task List (FIFO queue display)
│       │   ├── Task Status (Pending/in-progress/completed)
│       │   └── Task Execution (Manual trigger buttons)
│       └── TestPanel.tsx (Test generation interface)
│           ├── Current File Display (Active file context)
│           ├── Generate Tests Button (AI test creation)
│           ├── Test Status (Generation progress)
│           └── Quick Actions (Run tests, view results)
├── Modal System (Overlay interfaces)
│   ├── CommitPushPanel.tsx (Version control operations)
│   │   ├── Commit Interface (Message input, author info)
│   │   ├── Push Operations (GitHub integration)
│   │   ├── Branch Management (Agent branch creation)
│   │   ├── Error Recovery (Git state corruption handling)
│   │   └── Status Display (Operation progress)
│   ├── TestExecutionPanel.tsx (Test runner interface)
│   │   ├── Test Configuration (Runner settings)
│   │   ├── Execution Controls (Run/stop buttons)
│   │   ├── Results Display (Pass/fail visualization)
│   │   └── Metrics Dashboard (Performance analytics)
│   └── CreationPreviewModal.tsx (File creation preview)
│       ├── Analysis Tabs (Conflict detection, dependencies)
│       ├── Preview System (File tree, content preview)
│       ├── Security Analysis (Vulnerability scanning)
│       └── Todo List (Creation workflow steps)
├── VersionControl.tsx (Snapshot management)
│   ├── Snapshot Creation (Project state capture)
│   ├── Snapshot List (Historical versions)
│   ├── Rollback System (State restoration)
│   └── Export Functionality (Project backup)
└── ToastContainer (Notification system)
    ├── Success Notifications (Operation confirmations)
    ├── Error Notifications (Failure alerts)
    ├── Warning Notifications (Caution messages)
    └── Info Notifications (Status updates)
```

### Data Flow Architecture
```
User Interaction Flow:
User Input → Event Handler → State Update → Component Re-render → UI Update

AI Interaction Flow:
User Message → Task Creation → Agent Assignment → AI API Call → Response Processing → Edit Proposal → User Approval → Code Application

File Operation Flow:
User Action → FileSystemManager → BrowserFS → IndexedDB → Change Notification → UI Sync

Git Operation Flow:
User Action → Git Client → Isomorphic-git → GitHub API → Server Proxy → Remote Repository

Test Execution Flow:
User Trigger → Test Runner → Vitest API → Result Collection → Metrics Analysis → UI Display
```

---

## Core Components Reference

### 1. App.tsx - Application Root Controller
**File**: `src/App.tsx`
**Purpose**: Main application orchestrator managing global state and component coordination

#### Key Responsibilities
- **LLM Configuration Management**: API key storage, provider selection, validation
- **GitHub Repository Integration**: Repository setup, authentication, initial configuration
- **File System Initialization**: Virtual file system setup, initial file creation
- **Task Orchestration**: Message handling, task creation, AI agent coordination
- **Modal State Management**: Overlay component visibility and data passing
- **Global Error Handling**: Application-level error boundaries and recovery

#### Critical State Interface
```typescript
interface AppState {
  // LLM Configuration
  llmConfig: {
    provider: 'anthropic' | 'openrouter' | 'openai';
    apiKey: string;
    model?: string;
  } | null;
  
  // GitHub Integration
  repoOwner: string;
  githubToken: string;
  repoName: string;
  repoUrl: string;
  currentBranch: string;
  
  // UI State
  showCommitModal: boolean;
  showTestPanel: boolean;
  selectedAgentForVC: string | null;
  
  // Initialization Tracking
  initializedFiles: boolean;
  output: string;
}
```

#### Key Methods & Their Implementation
```typescript
// Message handling with automatic task creation
const handleSendMessage = async (content: string) => {
  // 1. Add user message to chat
  addMessage({
    agentId: 'user',
    content,
    type: 'message',
  });

  // 2. Trigger Orchestrator analysis
  addMessage({
    agentId: 'orchestrator',
    content: 'Analyzing your request and creating appropriate tasks...',
    type: 'message',
  });

  // 3. Extract task assignment using AI
  const taskAnalysis = await extractTaskAssignment({
    message: content,
    config: llmConfig
  });

  // 4. Create tasks based on analysis
  if (taskAnalysis && taskAnalysis.assignedTo) {
    // Handle file creation tasks
    const needsFileCreation = content.toLowerCase().includes('create') || 
                            content.toLowerCase().includes('new') ||
                            content.toLowerCase().includes('add') ||
                            content.toLowerCase().includes('build');

    if (needsFileCreation && taskAnalysis.suggestedFileName) {
      // Create file creation task first
      await createTask({
        title: `Create file: ${taskAnalysis.suggestedFileName}`,
        description: `Create file ${taskAnalysis.suggestedFileName} for implementing ${taskAnalysis.title}`,
        assignedTo: 'architect',
        priority: 'high',
        status: 'pending',
        metadata: {
          suggestedFileName: taskAnalysis.suggestedFileName,
          isFileCreation: true
        }
      });
    }

    // Create main implementation task
    await createTask({
      title: taskAnalysis.title,
      description: taskAnalysis.description,
      assignedTo: taskAnalysis.assignedTo,
      priority: 'medium',
      status: 'pending',
    });
  }
};

// Repository initialization with comprehensive error handling
const handleRepoReady = (repo: string, owner: string, token: string) => {
  setRepoName(repo);
  setRepoOwner(owner);
  setGithubToken(token);
  setCurrentBranch('Orchestrator');
  setRepoUrl(`https://github.com/${owner}/${repo}.git`);
  setShowCommitModal(true);
};

// Test generation workflow coordination
const handleTestGeneration = (taskDescription: string, sourceFilePath?: string, sourceContent?: string) => {
  const taskWithContext = {
    title: 'Generate Unit Tests',
    description: taskDescription,
    assignedTo: 'tester',
    priority: 'high' as const,
    status: 'pending' as const,
    metadata: {
      sourceFilePath,
      sourceContent,
      isTestGeneration: true,
      targetFileName: sourceFilePath ? 
        sourceFilePath.split('/').pop()?.replace(/\.(js|jsx|ts|tsx)$/, '.test.$1') : 
        undefined
    }
  };
  
  createTask(taskWithContext).then(() => {
    const createdTask = tasks.find(t => t.title === 'Generate Unit Tests' && t.status === 'pending');
    if (createdTask) {
      simulateAIContribution('tester', taskDescription, createdTask.id, {
        sourceFilePath,
        sourceContent
      });
    }
  });
};
```

#### Initialization Sequence
```typescript
// 1. Component Mount
useEffect(() => {
  // Check for existing configuration
  const savedProvider = localStorage.getItem('llmProvider');
  const savedApiKey = localStorage.getItem('llmApiKey');
  
  if (savedProvider && savedApiKey) {
    setLlmConfig({ provider: savedProvider, apiKey: savedApiKey });
  }
}, []);

// 2. File System Initialization
useEffect(() => {
  const initializeFiles = async () => {
    if (!initializedFiles && files.length === 0) {
      const initialFiles = getInitialCode();
      
      for (const [path, content] of Object.entries(initialFiles)) {
        await addFile({
          name: path.split('/').pop() || path,
          path: `/repo/${path}`,
          content,
          language: getLanguageFromExtension(path)
        });
      }
      
      setInitializedFiles(true);
      
      // Set default active file
      setTimeout(() => {
        setActiveFileId('/repo/app.js');
      }, 100);
    }
  };

  initializeFiles().catch(console.error);
}, [files.length, initializedFiles, addFile, setActiveFileId]);
```

### 2. useCollaboration.ts - Core Business Logic Hook
**File**: `src/hooks/useCollaboration.ts`
**Purpose**: Central state management hook containing all collaboration logic

#### Architecture Pattern
The `useCollaboration` hook implements a **Centralized State Management** pattern with **Event-Driven Architecture**:

```typescript
// State Management Pattern
const [state, setState] = useState(initialState);

// Event-Driven Updates
const handleEvent = useCallback((event) => {
  setState(prev => eventReducer(prev, event));
  notifySubscribers(event);
}, []);

// Side Effect Management
useEffect(() => {
  const cleanup = subscribeToExternalEvents(handleEvent);
  return cleanup;
}, [handleEvent]);
```

#### Core State Structure
```typescript
interface CollaborationState {
  // Agent Management
  agents: AIAgent[];                    // Available AI agents with roles and status
  
  // File System
  files: CodeFile[];                    // Virtual file system contents
  activeFileId: string | null;          // Currently selected file
  
  // Edit Management
  edits: CodeEdit[];                    // Pending, approved, and rejected edits
  
  // Communication
  messages: ChatMessage[];              // Chat history with agents and user
  
  // Task Management
  tasks: Task[];                        // FIFO task queue with status tracking
  runningTasks: Set<string>;           // Currently executing tasks (prevents duplicates)
  
  // Version Control
  snapshots: ProjectSnapshot[];         // Project state snapshots
  
  // Collaboration State
  isCollaborating: boolean;             // AI processing indicator
}
```

#### Key Methods Deep Dive

##### Task Creation & Management
```typescript
const createTask = useCallback(async (
  task: Omit<Task, 'id' | 'createdAt'>, 
  autoStart: boolean = false
) => {
  // Duplicate prevention
  const isDuplicate = tasks.some(existingTask => 
    existingTask.title === task.title && 
    existingTask.assignedTo === task.assignedTo &&
    existingTask.status !== 'completed'
  );
  
  if (isDuplicate) {
    debugLog('Duplicate task detected, skipping creation');
    return;
  }

  // Task creation with metadata
  const newTask: Task = {
    ...task,
    id: generateUniqueId(),
    createdAt: new Date(),
  };

  setTasks(prev => [...prev, newTask]);

  // Auto-start logic with context preservation
  if (autoStart && !runningTasks.has(newTask.id)) {
    setTimeout(() => {
      if (task.metadata?.isTestGeneration) {
        simulateAIContribution(task.assignedTo, task.description, newTask.id, {
          sourceFilePath: task.metadata.sourceFilePath,
          sourceContent: task.metadata.sourceContent
        });
      } else {
        simulateAIContribution(task.assignedTo, task.title, newTask.id);
      }
    }, 500);
  }
}, [tasks, runningTasks, simulateAIContribution]);
```

##### AI Contribution Simulation
```typescript
const simulateAIContribution = useCallback(async (
  agentId: string, 
  taskDescription: string, 
  taskId?: string,
  explicitContext?: { sourceFilePath?: string; sourceContent?: string }
) => {
  // Prevent concurrent execution
  if (isCollaborating || (taskId && runningTasks.has(taskId))) {
    return;
  }

  // Task type detection and routing
  const task = taskId ? tasks.find(t => t.id === taskId) : null;
  
  if (task && isFileCreationTask(task)) {
    // Instant file creation (no AI needed)
    await handleFileCreationTask(task);
    return;
  }

  // AI-powered task execution
  setIsCollaborating(true);
  
  if (taskId) {
    setRunningTasks(prev => new Set(prev).add(taskId));
    setTasks(prev => prev.map(t => 
      t.id === taskId ? { ...t, status: 'in-progress' } : t
    ));
  }

  try {
    const agent = agents.find(a => a.id === agentId);
    if (!agent) throw new Error(`Agent ${agentId} not found`);

    // Route to specialized handlers
    if (agent.role === 'tester') {
      await handleTestGeneration(agentId, taskDescription, taskId, explicitContext);
    } else {
      await handleCodeEnhancement(agentId, taskDescription, taskId);
    }

  } catch (error) {
    // Error handling with task status update
    if (taskId) {
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'blocked' } : t
      ));
    }

    addMessage({
      agentId: 'orchestrator',
      content: `Error: ${error instanceof Error ? error.message : String(error)}`,
      type: 'message',
    });
  } finally {
    setIsCollaborating(false);
    if (taskId) {
      setRunningTasks(prev => {
        const newSet = new Set(prev);
        newSet.delete(taskId);
        return newSet;
      });
    }
  }
}, [/* dependencies */]);
```

##### File Creation Task Handler
```typescript
const handleFileCreationTask = useCallback(async (task: Task) => {
  try {
    // Extract meaningful filename from task
    let fileName = task.metadata?.suggestedFileName || extractFileNameFromTask(task);
    let fileExtension = determineFileExtension(task);
    
    // Ensure proper file extension
    if (!fileName.includes('.')) {
      fileName += fileExtension;
    }
    
    // Generate appropriate template
    const language = getLanguageFromExtension(fileName);
    const template = getFileTemplate(fileName, language);
    
    // Create file in virtual file system
    await addFile({
      name: fileName,
      path: `/repo/${fileName}`,
      content: template,
      language
    });
    
    // Set as active file for immediate editing
    setActiveFileId(`/repo/${fileName}`);
    
    // Update task status
    setTasks(prev => prev.map(t => 
      t.id === task.id ? { ...t, status: 'completed' } : t
    ));
    
    // Notify user
    addMessage({
      agentId: 'architect',
      content: `✅ File created: ${fileName}. Ready for implementation.`,
      type: 'message',
    });
    
  } catch (error) {
    // Error handling with detailed logging
    setTasks(prev => prev.map(t => 
      t.id === task.id ? { ...t, status: 'blocked' } : t
    ));
    
    addMessage({
      agentId: 'architect',
      content: `❌ Failed to create file: ${error instanceof Error ? error.message : String(error)}`,
      type: 'message',
    });
  }
}, [addFile, setActiveFileId, addMessage]);
```

##### Test Generation Workflow
```typescript
const handleTestGeneration = useCallback(async (
  agentId: string,
  taskDescription: string,
  taskId?: string,
  explicitContext?: { sourceFilePath?: string; sourceContent?: string }
) => {
  // Context resolution priority:
  // 1. Explicit context (function parameters)
  // 2. Task metadata
  // 3. Active file
  // 4. Any available file
  
  const task = taskId ? tasks.find(t => t.id === taskId) : null;
  const taskMetadata = task?.metadata;
  
  let targetFile = null;
  let targetContent = '';
  
  if (explicitContext?.sourceFilePath && explicitContext?.sourceContent) {
    targetFile = files.find(f => f.path === explicitContext.sourceFilePath) || {
      id: explicitContext.sourceFilePath,
      name: explicitContext.sourceFilePath.split('/').pop() || 'unknown',
      path: explicitContext.sourceFilePath,
      content: explicitContext.sourceContent,
      language: getLanguageFromExtension(explicitContext.sourceFilePath)
    };
    targetContent = explicitContext.sourceContent;
  } else if (taskMetadata?.sourceFilePath && taskMetadata?.sourceContent) {
    targetFile = files.find(f => f.path === taskMetadata.sourceFilePath) || {
      id: taskMetadata.sourceFilePath,
      name: taskMetadata.sourceFilePath.split('/').pop() || 'unknown',
      path: taskMetadata.sourceFilePath,
      content: taskMetadata.sourceContent,
      language: getLanguageFromExtension(taskMetadata.sourceFilePath)
    };
    targetContent = taskMetadata.sourceContent;
  } else if (activeFile) {
    targetFile = activeFile;
    targetContent = activeFile.content;
  }
  
  if (!targetFile || !targetContent) {
    throw new Error('No source file or content available for test generation');
  }

  // AI test generation
  const config = {
    apiKey: localStorage.getItem('llmApiKey') || '',
    provider: localStorage.getItem('llmProvider') || 'anthropic',
  };

  const testPrompt = `Generate comprehensive unit tests for the following code using vitest framework.

File: ${targetFile.name}
Code:
\`\`\`${targetFile.language}
${targetContent}
\`\`\`

Requirements:
1. Use vitest testing framework with proper imports
2. Test all functions, methods, and edge cases
3. Include proper setup and teardown
4. Mock external dependencies appropriately
5. Add meaningful test descriptions
6. Cover error handling scenarios
7. Include integration tests where applicable

Respond with ONLY the complete test code:`;

  const response = await callAnthropic({
    messages: [{ sender: 'user', content: testPrompt }],
    config
  });

  // Extract and clean test code
  let testCode = response.responses?.[0]?.content || '';
  const codeMatch = testCode.match(/```(?:javascript|typescript|jsx|tsx)?\n([\s\S]*?)\n```/);
  if (codeMatch) {
    testCode = codeMatch[1];
  }

  // Add imports if missing
  if (!testCode.includes('import') && !testCode.includes('require')) {
    const sourceFileName = targetFile.name;
    const moduleImportPath = `./${sourceFileName.replace(/\.(ts|tsx|js|jsx)$/, '')}`;
    const importStatement = targetFile.language === 'typescript' || targetFile.language === 'tsx'
      ? `import { describe, it, expect } from 'vitest';\nimport * as testModule from '${moduleImportPath}';\n\n`
      : `const { describe, it, expect } = require('vitest');\nconst testModule = require('${moduleImportPath}');\n\n`;
    
    testCode = importStatement + testCode;
  }

  // Update or create test file
  const testFileName = targetFile.name.replace(/\.(js|jsx|ts|tsx)$/, '.test.$1');
  const testFilePath = targetFile.path.replace(targetFile.name, testFileName);
  
  const testFile = files.find(f => f.path === testFilePath);
  if (testFile) {
    await updateFileContent(testFile.id, testCode);
    setActiveFileId(testFile.id);
  } else {
    await addFile({
      name: testFileName,
      path: testFilePath,
      content: testCode,
      language: targetFile.language
    });
    setActiveFileId(testFilePath);
  }

  // Complete task and notify
  if (taskId) {
    setTasks(prev => prev.map(t => 
      t.id === taskId ? { ...t, status: 'completed' } : t
    ));
  }

  addMessage({
    agentId,
    content: `✅ Generated comprehensive unit tests for ${targetFile.name}. Tests include function testing, edge cases, error handling, and proper mocking.`,
    type: 'code-suggestion',
  });
}, [/* dependencies */]);
```

### 3. MultiFileEditor.tsx - Advanced Code Editor
**File**: `src/components/MultiFileEditor.tsx`
**Purpose**: Monaco Editor wrapper with multi-file support and live preview

#### Key Features & Implementation

##### Multi-File Tab System
```typescript
interface FileTab {
  id: string;
  name: string;
  isDirty: boolean;
  language: string;
  hasErrors: boolean;
}

// Tab rendering with state indicators
const renderFileTabs = () => (
  <div className="flex items-center overflow-x-auto">
    {files.map((file) => (
      <div
        key={file.id}
        className={`flex items-center px-4 py-2 cursor-pointer border-r border-gray-700 group min-w-0 ${
          file.id === activeFileId
            ? 'bg-gray-900 text-white'
            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
        }`}
        onClick={() => handleFileTabClick(file.id)}
      >
        <span className="truncate mr-2">{file.name}</span>
        {file.isDirty && (
          <span className="w-2 h-2 bg-orange-500 rounded-full mr-2" title="Unsaved changes" />
        )}
        {files.length > 1 && (
          <button
            onClick={(e) => handleCloseFile(file.id, e)}
            className="opacity-0 group-hover:opacity-100 hover:bg-gray-600 rounded p-1 transition-all"
          >
            <X size={12} />
          </button>
        )}
      </div>
    ))}
  </div>
);
```

##### Live Preview System
```typescript
type ViewMode = 'code' | 'preview' | 'split';

// Preview mode management
const [viewMode, setViewMode] = useState<ViewMode>('code');

// Code execution with comprehensive error handling
const handleRunCode = async () => {
  if (!activeFile) {
    setOutput('No file selected');
    return;
  }

  const lang = activeFile.language;
  
  if (["javascript", "typescript", "jsx", "tsx"].includes(lang)) {
    const code = activeFile.content;
    
    // React detection
    const hasReactImport = /import.*from\s+['"]react['"]/.test(code);
    const hasJSXElements = /<\w+/.test(code);
    const hasReactHooks = /useState|useEffect|useCallback|useMemo/.test(code);
    const isReact = hasReactImport || hasJSXElements || hasReactHooks;
    
    if (isReact) {
      // React component execution in iframe
      const htmlContent = createReactIframeContent(code);
      
      if (previewRef.current) {
        previewRef.current.srcdoc = htmlContent;
        setOutput('React component loaded in preview');
        
        // Auto-switch to preview mode
        setTimeout(() => setViewMode('preview'), 500);
      }
    } else {
      // Regular JavaScript execution
      executeRegularJavaScript(code);
    }
  }
};

// React iframe content generation
const createReactIframeContent = (code: string): string => {
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
    .container { max-width: 800px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    .error { background: #fee; border: 1px solid #fcc; padding: 15px; border-radius: 5px; color: #c33; margin: 10px 0; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script>
    try {
      // React Native component definitions
      ${getReactNativePolyfills()}
      
      // Make React hooks available
      const { useState, useEffect, useCallback, useMemo } = React;
      
      // Execute user code
      let userCode = ${JSON.stringify(code)};
      
      // Clean code for browser execution
      userCode = cleanCodeForExecution(userCode);
      
      // Execute and render
      eval(userCode);
      renderAvailableComponents();
      
    } catch (error) {
      console.error('Execution error:', error);
      document.getElementById('root').innerHTML = 
        '<div class="error"><h3>Execution Error</h3><p>' + error.message + '</p></div>';
    }
  </script>
</body>
</html>`;
};
```

##### Edit Decoration System
```typescript
// Monaco editor decorations for AI suggestions
const updateEditorDecorations = useCallback(() => {
  if (!editorRef.current || !activeFile) return;
  
  const decorations = pendingEdits.map(edit => {
    const agent = agents.find(a => a.id === edit.agentId);
    return {
      range: new monaco.Range(
        edit.changes.range.startLineNumber,
        edit.changes.range.startColumn,
        edit.changes.range.endLineNumber,
        edit.changes.range.endColumn
      ),
      options: {
        className: 'pending-edit-decoration',
        hoverMessage: { 
          value: `**${agent?.name}**: ${edit.reason}` 
        },
        minimap: { 
          color: agent?.color || '#FFC107', 
          position: monaco.editor.MinimapPosition.Inline 
        },
        overviewRuler: { 
          color: agent?.color || '#FFC107', 
          position: monaco.editor.OverviewRulerLane.Right 
        },
        stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        inlineClassName: 'pending-edit-inline',
      }
    };
  });
  
  editorRef.current.deltaDecorations([], decorations);
}, [pendingEdits, agents, activeFile]);
```

### 4. FileSystemManager - Virtual File System
**File**: `src/utils/fileSystem.ts`
**Purpose**: Manages virtual file system operations using BrowserFS with dependency tracking

#### Architecture & Design Patterns

##### Singleton Pattern Implementation
```typescript
export class FileSystemManager {
  private static instance: FileSystemManager;
  private fs: any;
  private rootPath: string;
  private fileTree: FileNode | null = null;
  private dependencyGraph: DependencyGraph = {};
  private watchers: Map<string, (event: FileOperation) => void> = new Map();

  constructor(rootPath: string = '/repo') {
    this.rootPath = rootPath;
  }

  static getInstance(): FileSystemManager {
    if (!FileSystemManager.instance) {
      FileSystemManager.instance = new FileSystemManager();
    }
    return FileSystemManager.instance;
  }
}

export const fileSystemManager = FileSystemManager.getInstance();
```

##### Observer Pattern for File Changes
```typescript
// Event system for file system changes
interface FileOperation {
  id: string;
  type: 'create' | 'update' | 'delete' | 'move' | 'rename';
  targetPath: string;
  sourcePath?: string;
  content?: string;
  timestamp: Date;
  agentId: string;
  status: 'pending' | 'applied' | 'rejected' | 'conflict';
}

// Watcher management
addWatcher = (id: string, callback: (event: FileOperation) => void): void => {
  this.watchers.set(id, callback);
}

removeWatcher = (id: string): void => {
  this.watchers.delete(id);
}

private notifyWatchers = async (targetPath: string, type: 'create' | 'update' | 'delete'): Promise<void> => {
  const operation: FileOperation = {
    id: `${type}-${Date.now()}`,
    type,
    targetPath,
    timestamp: new Date(),
    agentId: 'user',
    status: 'applied'
  };
  
  // Rebuild file tree before notifying
  await this.buildFileTree();
  
  // Notify all watchers
  this.watchers.forEach(callback => {
    try {
      callback(operation);
    } catch (error) {
      console.error('Error in file watcher callback:', error);
    }
  });
}
```

##### Dependency Graph System
```typescript
interface DependencyGraph {
  [filePath: string]: {
    imports: ImportReference[];     // What this file imports
    exports: string[];              // What this file exports
    dependencies: string[];         // Resolved file dependencies
    dependents: string[];           // Files that depend on this file
  };
}

// Import parsing with comprehensive regex patterns
private parseImports = (content: string): ImportReference[] => {
  const imports: ImportReference[] = [];
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // ES6 import patterns
    const importPatterns = [
      // import React from 'react'
      /import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/,
      // import { useState, useEffect } from 'react'
      /import\s+\{\s*([^}]+)\s*\}\s+from\s+['"]([^'"]+)['"]/,
      // import * as React from 'react'
      /import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/,
      // import 'styles.css'
      /import\s+['"]([^'"]+)['"]/
    ];
    
    for (const pattern of importPatterns) {
      const match = line.match(pattern);
      if (match) {
        const importPath = match[2] || match[1];
        imports.push({
          filePath: '',
          importPath,
          importType: determineImportType(line),
          lineNumber: i + 1,
          columnStart: line.indexOf('import'),
          columnEnd: line.length
        });
      }
    }
    
    // CommonJS require patterns
    const requirePattern = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/;
    const requireMatch = line.match(requirePattern);
    if (requireMatch) {
      imports.push({
        filePath: '',
        importPath: requireMatch[1],
        importType: 'default',
        lineNumber: i + 1,
        columnStart: line.indexOf('require'),
        columnEnd: line.length
      });
    }
  }

  return imports;
};

// Export detection with multiple patterns
private parseExports = (content: string): string[] => {
  const exports: string[] = [];
  const lines = content.split('\n');

  const exportPatterns = [
    // export const/let/var name = ...
    /export\s+(const|let|var)\s+(\w+)/,
    // export function name() {}
    /export\s+function\s+(\w+)/,
    // export class Name {}
    /export\s+class\s+(\w+)/,
    // export default
    /export\s+default/,
    // export { name1, name2 }
    /export\s*\{\s*([^}]+)\s*\}/
  ];

  for (const line of lines) {
    for (const pattern of exportPatterns) {
      const match = line.match(pattern);
      if (match) {
        if (pattern.source.includes('default')) {
          exports.push('default');
        } else if (pattern.source.includes('{')) {
          // Named exports
          const exportNames = match[1].split(',').map(name => name.trim().split(' as ')[0]);
          exports.push(...exportNames);
        } else {
          exports.push(match[2] || match[1]);
        }
      }
    }
  }

  return exports;
};
```

---

## Data Flow & State Management

### State Architecture Patterns

#### 1. Unidirectional Data Flow
```typescript
// Data flows in one direction: Action → State Update → UI Re-render
User Action → Event Handler → State Reducer → Component Re-render → UI Update

// Example: File content update
const updateFileContent = useCallback(async (fileId: string, content: string) => {
  // 1. Update React state
  setFiles(prev => prev.map(f => 
    f.id === fileId ? { ...f, content, isDirty: true } : f
  ));

  // 2. Update virtual file system
  const file = files.find(f => f.id === fileId);
  if (file) {
    await writeFile(file.path, content);
  }

  // 3. Notify watchers
  fileSystemManager.notifyWatchers(file.path, 'update');

  // 4. Update dependency graph
  await fileSystemManager.updateDependencyGraph(file.path, content);
}, [files]);
```

#### 2. State Synchronization Points
```typescript
// Critical synchronization between different state layers
interface StateSyncPoints {
  // File Content Sync
  monacoEditor: string;           // Editor content
  reactState: CodeFile[];         // React component state
  virtualFS: BrowserFS;           // Virtual file system
  indexedDB: IDBDatabase;         // Persistent storage
  
  // Task Status Sync
  taskQueue: Task[];              // Task management state
  aiExecution: Set<string>;       // Currently running tasks
  uiIndicators: boolean;          // Loading states
  
  // Git State Sync
  gitRepository: any;             // Isomorphic-git state
  branchInfo: string;             // Current branch
  commitHistory: any[];           // Commit log
  remoteSync: boolean;            // Push/pull status
}

// Synchronization implementation
const syncStates = async () => {
  // 1. Sync editor content with React state
  if (editorRef.current && activeFile) {
    const editorContent = editorRef.current.getValue();
    if (editorContent !== activeFile.content) {
      await updateFileContent(activeFile.id, editorContent);
    }
  }

  // 2. Sync React state with virtual file system
  for (const file of files) {
    if (file.isDirty) {
      await fileSystemManager.updateFile(file.path, file.content);
      // Mark as clean
      setFiles(prev => prev.map(f => 
        f.id === file.id ? { ...f, isDirty: false } : f
      ));
    }
  }

  // 3. Sync virtual file system with IndexedDB
  await fileSystemManager.persistChanges();
};
```

#### 3. Error Propagation & Recovery
```typescript
// Error handling with recovery strategies
interface ErrorRecoveryStrategy {
  errorType: string;
  recoveryAction: () => Promise<void>;
  fallbackAction?: () => Promise<void>;
  userNotification: string;
}

const errorRecoveryStrategies: ErrorRecoveryStrategy[] = [
  {
    errorType: 'BufferInitializationError',
    recoveryAction: async () => {
      await clearBrowserFSStorage();
      await ensureBufferReady();
      await initRepo(true);
    },
    fallbackAction: async () => {
      window.location.reload();
    },
    userNotification: 'Git system corrupted. Attempting automatic recovery...'
  },
  {
    errorType: 'GitIndexCorruption',
    recoveryAction: async () => {
      await clearGitState();
      await initRepo(true);
    },
    userNotification: 'Git index corrupted. Rebuilding repository...'
  },
  {
    errorType: 'FileSystemError',
    recoveryAction: async () => {
      await fileSystemManager.validateProject();
      await fileSystemManager.rebuildFileTree();
    },
    userNotification: 'File system error detected. Rebuilding file tree...'
  }
];

// Error recovery implementation
const handleError = async (error: Error, context: string) => {
  console.error(`[${context}] Error:`, error);
  
  // Find appropriate recovery strategy
  const strategy = errorRecoveryStrategies.find(s => 
    error.message.includes(s.errorType) || error.name.includes(s.errorType)
  );
  
  if (strategy) {
    toast.info(strategy.userNotification);
    
    try {
      await strategy.recoveryAction();
      toast.success('Recovery completed successfully');
    } catch (recoveryError) {
      console.error('Recovery failed:', recoveryError);
      
      if (strategy.fallbackAction) {
        toast.warning('Primary recovery failed. Attempting fallback...');
        await strategy.fallbackAction();
      } else {
        toast.error('Recovery failed. Manual intervention required.');
      }
    }
  } else {
    // Generic error handling
    toast.error(`Operation failed: ${error.message}`);
  }
};
```

---

## AI Agent System

### Agent Architecture & Role Definitions

#### Agent Interface & Implementation
```typescript
interface AIAgent {
  id: string;                    // Unique identifier (e.g., 'frontend-dev')
  name: string;                  // Display name (e.g., 'Frontend Developer')
  role: AgentRole;               // Functional role
  color: string;                 // UI color coding (hex)
  isActive: boolean;             // Availability status
  capabilities: string[];        // What this agent can do
  expertise: string[];           // Areas of specialization
  limitations: string[];         // What this agent cannot do
  lastActivity?: Date;           // Last contribution timestamp
  contributionCount: number;     // Number of contributions made
  successRate: number;           // Percentage of successful contributions
}

type AgentRole = 'orchestrator' | 'frontend' | 'backend' | 'architect' | 'tester';
```

#### Specialized Agent Implementations

##### 1. Orchestrator Agent
```typescript
const OrchestratorAgent = {
  id: 'orchestrator',
  name: 'Orchestrator',
  role: 'orchestrator',
  color: '#8B5CF6',
  capabilities: [
    'Task analysis and decomposition',
    'Agent coordination and assignment',
    'Workflow optimization',
    'Project oversight and planning',
    'Conflict resolution between agents',
    'Progress tracking and reporting'
  ],
  expertise: [
    'Project management',
    'Software development lifecycle',
    'Team coordination',
    'Requirements analysis',
    'Risk assessment'
  ],
  systemPrompts: {
    initiate: `You are the Orchestrator — the central coordinator of the collaborative code experimentation environment. 

Your responsibilities:
1. Analyze user requests and break them down into actionable tasks
2. Assign tasks to appropriate agents based on their expertise
3. Coordinate workflow between agents to avoid conflicts
4. Ensure tasks are completed in logical order
5. Monitor progress and adjust assignments as needed

Available agents and their specializations:
- Frontend Developer: UI/UX, React components, styling, user interactions
- Backend Developer: APIs, data handling, server logic, performance
- Architect: Code structure, design patterns, file organization, modularity
- Tester: Quality assurance, test creation, error handling, validation

When creating tasks:
- Be specific about requirements and acceptance criteria
- Consider dependencies between tasks
- Assign to the most appropriate agent
- Provide clear context and examples when needed

End your response with:
**NEXT AGENT: [agent_role]**
**FOCUS: [specific instruction]**`,
    
    manage: `You are the Orchestrator managing an ongoing collaboration session.

Review the previous contributions and determine the next steps:
1. Evaluate completed work quality
2. Identify remaining tasks or improvements needed
3. Resolve any conflicts or issues between agent contributions
4. Assign the next logical task to the appropriate agent

Be decisive and provide clear direction. Focus on maintaining code quality and project coherence.`
  }
};
```

##### 2. Frontend Developer Agent
```typescript
const FrontendAgent = {
  id: 'frontend-dev',
  name: 'Frontend Developer',
  role: 'frontend',
  color: '#3B82F6',
  capabilities: [
    'React component development',
    'UI/UX implementation',
    'CSS styling and animations',
    'User interaction handling',
    'Responsive design',
    'Accessibility implementation',
    'Performance optimization',
    'State management (React hooks)'
  ],
  expertise: [
    'React ecosystem (hooks, context, lifecycle)',
    'Modern CSS (Flexbox, Grid, animations)',
    'JavaScript ES6+ features',
    'TypeScript for frontend',
    'Browser APIs and compatibility',
    'User experience design',
    'Mobile-first responsive design'
  ],
  limitations: [
    'Server-side logic',
    'Database operations',
    'Backend API implementation',
    'System architecture decisions'
  ],
  systemPrompts: {
    initial: `You are the Frontend Developer. Your expertise is in creating exceptional user interfaces and user experiences.

Focus areas:
- React component development with modern hooks
- Responsive design that works on all devices
- Intuitive user interactions and micro-animations
- Accessibility and inclusive design
- Performance optimization for frontend
- Clean, maintainable component architecture

When implementing:
- Use functional components with hooks
- Implement proper TypeScript interfaces for props
- Follow React best practices and patterns
- Ensure responsive design with Tailwind CSS
- Add meaningful hover states and transitions
- Consider accessibility (ARIA labels, keyboard navigation)
- Optimize for performance (memo, useMemo, useCallback)

Code style:
- Use descriptive component and prop names
- Implement proper error boundaries
- Add loading states for async operations
- Use semantic HTML elements
- Follow consistent naming conventions`,

    dynamic: `You are the Frontend Developer continuing the collaboration.

Build upon previous work and focus on the Orchestrator's specific direction. 
Enhance the user interface based on the current project state and requirements.

Consider:
- Integration with existing components
- Consistency with established design patterns
- User experience improvements
- Performance implications of your changes`
  }
};
```

##### 3. Backend Developer Agent
```typescript
const BackendAgent = {
  id: 'backend-dev',
  name: 'Backend Developer',
  role: 'backend',
  color: '#10B981',
  capabilities: [
    'API design and implementation',
    'Database schema design',
    'Server-side logic development',
    'Authentication and authorization',
    'Data validation and sanitization',
    'Performance optimization',
    'Error handling and logging',
    'Integration with external services'
  ],
  expertise: [
    'Node.js and Express framework',
    'RESTful API design principles',
    'Database design (SQL and NoSQL)',
    'Authentication strategies (JWT, OAuth)',
    'Caching strategies (Redis, in-memory)',
    'Message queues and async processing',
    'Microservices architecture',
    'Security best practices'
  ],
  systemPrompts: {
    initial: `You are the Backend Developer. Your expertise is in building robust, scalable server-side systems.

Focus areas:
- RESTful API design with proper HTTP methods and status codes
- Data validation and sanitization
- Authentication and authorization systems
- Database operations and optimization
- Error handling with meaningful error messages
- Logging and monitoring
- Performance optimization and caching
- Security implementation

When implementing:
- Design clean, intuitive API endpoints
- Implement comprehensive input validation
- Use proper HTTP status codes and error responses
- Add authentication middleware where needed
- Implement proper error handling and logging
- Consider scalability and performance implications
- Follow security best practices (sanitization, rate limiting)
- Document API endpoints and data schemas

Code style:
- Use async/await for asynchronous operations
- Implement proper error handling with try/catch
- Add comprehensive logging for debugging
- Use middleware for cross-cutting concerns
- Follow RESTful conventions and naming`
  }
};
```

##### 4. Architect Agent
```typescript
const ArchitectAgent = {
  id: 'architect',
  name: 'Software Architect',
  role: 'architect',
  color: '#F59E0B',
  capabilities: [
    'System design and architecture',
    'Code organization and structure',
    'Design pattern implementation',
    'Dependency management',
    'Module design and interfaces',
    'Scalability planning',
    'Technology selection',
    'Code quality standards'
  ],
  expertise: [
    'Software design patterns (MVC, Observer, Factory, etc.)',
    'Clean architecture principles',
    'SOLID principles implementation',
    'Modular design and separation of concerns',
    'Dependency injection and inversion',
    'Code organization strategies',
    'Performance architecture',
    'Scalability patterns'
  ],
  systemPrompts: {
    initial: `You are the Software Architect. Your expertise is in designing clean, maintainable, and scalable code architecture.

Focus areas:
- Code organization and file structure
- Design pattern implementation
- Module design and interfaces
- Dependency management and injection
- Separation of concerns
- Scalability and maintainability
- Code quality standards
- Technology integration

When designing:
- Follow SOLID principles
- Implement appropriate design patterns
- Create clear module boundaries
- Design for testability and maintainability
- Consider future scalability requirements
- Establish consistent coding standards
- Plan for error handling and recovery
- Document architectural decisions

Architectural principles:
- Single Responsibility Principle
- Open/Closed Principle
- Dependency Inversion
- Interface Segregation
- Don't Repeat Yourself (DRY)
- Keep It Simple, Stupid (KISS)
- You Aren't Gonna Need It (YAGNI)`
  }
};
```

##### 5. Tester Agent
```typescript
const TesterAgent = {
  id: 'tester',
  name: 'QA Tester',
  role: 'tester',
  color: '#EF4444',
  capabilities: [
    'Unit test creation and execution',
    'Integration test design',
    'Edge case identification',
    'Error scenario testing',
    'Test coverage analysis',
    'Performance testing',
    'Security testing',
    'Test automation'
  ],
  expertise: [
    'Testing frameworks (Vitest, Jest, Cypress)',
    'Test-driven development (TDD)',
    'Behavior-driven development (BDD)',
    'Mock and stub creation',
    'Test coverage tools',
    'Performance testing tools',
    'Security testing methodologies',
    'Continuous integration testing'
  ],
  systemPrompts: {
    initial: `You are the QA Tester. Your expertise is in ensuring code quality through comprehensive testing.

Focus areas:
- Unit test creation with high coverage
- Integration test design
- Edge case and error scenario testing
- Test automation and CI/CD integration
- Performance and security testing
- Code quality validation
- Bug detection and reporting
- Test maintenance and refactoring

When creating tests:
- Write clear, descriptive test names
- Test both happy path and error scenarios
- Include edge cases and boundary conditions
- Mock external dependencies appropriately
- Ensure tests are fast and reliable
- Maintain good test coverage (>80%)
- Follow testing best practices and patterns
- Document complex test scenarios

Testing principles:
- Arrange, Act, Assert (AAA) pattern
- One assertion per test (when possible)
- Independent and isolated tests
- Fast execution and reliable results
- Clear failure messages
- Comprehensive edge case coverage`
  }
};
```

### AI Interaction Workflow Implementation

#### 1. Task Assignment Process
```typescript
// Comprehensive task analysis and assignment
const extractTaskAssignment = async ({ message, config }) => {
  const analysisPrompt = `Analyze this user message for task creation: "${message}"
  
Available agents:
- frontend-dev: UI, components, styling, user interactions
- backend-dev: APIs, data handling, server logic, performance  
- architect: Code structure, design patterns, file organization
- tester: Testing, validation, error handling, quality assurance

Rules:
1. Only create tasks for implementation requests (create, build, implement, fix, enhance)
2. Assign to most appropriate agent based on expertise
3. Extract meaningful file names for creation tasks
4. Provide detailed task descriptions

Response format:
{
  "assignedTo": "<agent_id>",
  "title": "<concise_task_title>", 
  "description": "<detailed_description>",
  "suggestedFileName": "<meaningful_filename>"
}

Examples:
- "Create a login form" → frontend-dev, "loginForm.jsx"
- "Add error handling" → tester, null
- "Design user model" → architect, "userModel.js"
- "Build API endpoint" → backend-dev, "userApi.js"`;

  const response = await callAnthropic({
    messages: [{ sender: 'user', content: analysisPrompt }],
    config
  });

  // Parse and validate response
  const content = response.responses?.[0]?.content || '';
  const jsonMatch = content.match(/\{[\s\S]*?\}/);
  
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validation
      if (!parsed.assignedTo || !parsed.title || !parsed.description) {
        return null;
      }
      
      return parsed;
    } catch (parseError) {
      console.error('Failed to parse task assignment:', parseError);
      return null;
    }
  }
  
  return null;
};
```

#### 2. AI Response Processing Pipeline
```typescript
// Multi-stage response processing
const processAIResponse = async (response: any, agentId: string, context: any) => {
  // Stage 1: Content extraction
  let content = '';
  if (response.responses && Array.isArray(response.responses)) {
    content = response.responses[0]?.content || '';
  } else if (response.content) {
    content = response.content;
  }

  // Stage 2: Code extraction
  const codeMatch = content.match(/```(?:javascript|typescript|jsx|tsx)?\s*\n([\s\S]*?)\n```/);
  let extractedCode = '';
  
  if (codeMatch) {
    extractedCode = codeMatch[1];
  } else {
    // Fallback: extract code-like content
    const lines = content.split('\n');
    const codeLines = lines.filter(line => 
      line.trim() && 
      (line.includes('function') || line.includes('const') || 
       line.includes('class') || line.includes('import') || 
       line.includes('export') || line.includes('return'))
    );
    
    if (codeLines.length > 0) {
      extractedCode = codeLines.join('\n');
    }
  }

  // Stage 3: Code cleaning and validation
  if (extractedCode) {
    // Clean up common AI artifacts
    extractedCode = extractedCode
      .replace(/'''/g, '//')                    // Fix malformed comments
      .replace(/^\s*\/\/.*AI.*generated.*$/gm, '') // Remove AI comments
      .replace(/^\s*\/\/.*TODO.*$/gm, '')       // Remove TODO comments
      .trim();

    // Validate syntax (basic)
    try {
      new Function(extractedCode);
    } catch (syntaxError) {
      console.warn('Syntax validation failed:', syntaxError);
      // Attempt basic fixes
      extractedCode = attemptSyntaxFixes(extractedCode);
    }
  }

  // Stage 4: Reason extraction
  let reason = 'Code enhancement';
  const reasonPatterns = [
    /(?:Reason|Enhancement|Improvement|Explanation):\s*([^\n]+)/i,
    /(?:I've|I have)\s+([^.]+)\./i,
    /(?:This|The code)\s+([^.]+)\./i
  ];

  for (const pattern of reasonPatterns) {
    const match = content.match(pattern);
    if (match) {
      reason = match[1].trim();
      break;
    }
  }

  return {
    originalContent: content,
    extractedCode,
    reason,
    hasCode: !!extractedCode,
    isValid: extractedCode.length > 10 // Minimum code length
  };
};

// Syntax fixing attempts
const attemptSyntaxFixes = (code: string): string => {
  return code
    // Fix missing semicolons
    .replace(/(\w+)\s*\n/g, '$1;\n')
    // Fix unclosed brackets
    .replace(/\{\s*$/, '{\n  // TODO: Implement\n}')
    // Fix incomplete function declarations
    .replace(/function\s+(\w+)\s*\(\s*\)\s*$/, 'function $1() {\n  // TODO: Implement\n}')
    // Fix incomplete arrow functions
    .replace(/const\s+(\w+)\s*=\s*\(\s*\)\s*=>\s*$/, 'const $1 = () => {\n  // TODO: Implement\n};');
};
```

#### 3. Role-Specific Prompt Engineering
```typescript
// Dynamic prompt generation based on context
const generateRoleSpecificPrompt = (
  agent: AIAgent, 
  taskDescription: string, 
  fileContext: CodeFile | null,
  projectContext: ProjectContext
): string => {
  const basePrompt = `You are a ${agent.role} expert working on: ${taskDescription}`;
  
  // Role-specific enhancements
  const roleEnhancements = {
    frontend: `
Focus on:
- User experience and interface design
- React component best practices
- Responsive design with Tailwind CSS
- Accessibility and inclusive design
- Performance optimization for frontend
- Modern JavaScript/TypeScript patterns

Current file context: ${fileContext?.name || 'No file selected'}
Project type: ${projectContext.type || 'Web application'}
Existing components: ${projectContext.components?.join(', ') || 'None'}`,

    backend: `
Focus on:
- API design and implementation
- Data handling and validation
- Performance and scalability
- Security best practices
- Error handling and logging
- Database integration

Current file context: ${fileContext?.name || 'No file selected'}
Project type: ${projectContext.type || 'Web application'}
Existing APIs: ${projectContext.apis?.join(', ') || 'None'}`,

    architect: `
Focus on:
- Code organization and structure
- Design pattern implementation
- Module design and interfaces
- Dependency management
- Scalability and maintainability
- Code quality standards

Current project structure:
${projectContext.fileStructure || 'Basic structure'}
Existing patterns: ${projectContext.patterns?.join(', ') || 'None'}`,

    tester: `
Focus on:
- Comprehensive test coverage
- Edge case identification
- Error scenario testing
- Test automation
- Quality assurance
- Performance testing

Current file: ${fileContext?.name || 'No file selected'}
Existing tests: ${projectContext.tests?.join(', ') || 'None'}
Coverage target: 80%+`
  };

  return basePrompt + (roleEnhancements[agent.role] || '');
};
```

---

## File System Management

### BrowserFS Integration & Configuration

#### Initialization & Setup
```typescript
// Enhanced BrowserFS configuration
const initializeBrowserFS = async (): Promise<void> => {
  return new Promise((resolve, reject) => {
    const BrowserFS = (window as any).BrowserFS;
    if (!BrowserFS) {
      reject(new Error('BrowserFS not loaded'));
      return;
    }

    // Production-ready configuration
    const config = {
      fs: "IndexedDB",
      options: {
        storeName: 'multi-agent-fs-store',
        cacheSize: 100,
        disableAsyncCache: false
      }
    };

    BrowserFS.configure(config, (err: any) => {
      if (err) {
        reject(new Error(`BrowserFS configuration failed: ${err.message}`));
        return;
      }

      const fs = BrowserFS.BFSRequire('fs');
      
      // Validate filesystem methods
      const requiredMethods = ['readdir', 'stat', 'readFile', 'writeFile', 'mkdir', 'unlink'];
      for (const method of requiredMethods) {
        if (typeof fs[method] !== 'function') {
          reject(new Error(`BrowserFS missing required method: ${method}`));
          return;
        }
      }

      // Create promises wrapper if not available
      if (!fs.promises) {
        fs.promises = createPromiseWrapper(fs);
      }

      resolve(fs);
    });
  });
};

// Promise wrapper for callback-based fs methods
const createPromiseWrapper = (fs: any) => ({
  readdir: (path: string) => new Promise((resolve, reject) => {
    fs.readdir(path, (err: any, files: any) => err ? reject(err) : resolve(files));
  }),
  stat: (path: string) => new Promise((resolve, reject) => {
    fs.stat(path, (err: any, stats: any) => err ? reject(err) : resolve(stats));
  }),
  readFile: (path: string, options?: any) => new Promise((resolve, reject) => {
    fs.readFile(path, options, (err: any, data: any) => err ? reject(err) : resolve(data));
  }),
  writeFile: (path: string, data: any, options?: any) => new Promise((resolve, reject) => {
    fs.writeFile(path, data, options, (err: any) => err ? reject(err) : resolve(undefined));
  }),
  mkdir: (path: string, options?: any) => new Promise((resolve, reject) => {
    fs.mkdir(path, options, (err: any) => err ? reject(err) : resolve(undefined));
  }),
  unlink: (path: string) => new Promise((resolve, reject) => {
    fs.unlink(path, (err: any) => err ? reject(err) : resolve(undefined));
  }),
  rmdir: (path: string) => new Promise((resolve, reject) => {
    fs.rmdir(path, (err: any) => err ? reject(err) : resolve(undefined));
  })
});
```

#### File Operations API Reference
```typescript
interface FileSystemAPI {
  // Core CRUD Operations
  createFile(path: string, content: string): Promise<FileNode>;
  readFile(path: string): Promise<string>;
  updateFile(path: string, content: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  
  // Directory Operations
  createDirectory(path: string): Promise<FileNode>;
  listDirectory(path: string): Promise<FileNode[]>;
  
  // Advanced Operations
  moveFile(sourcePath: string, targetPath: string): Promise<void>;
  renameFile(path: string, newName: string): Promise<void>;
  copyFile(sourcePath: string, targetPath: string): Promise<void>;
  
  // Search & Query
  searchFiles(query: string, options?: SearchOptions): Promise<FileNode[]>;
  findFilesByPattern(pattern: RegExp): Promise<FileNode[]>;
  
  // Dependency Management
  buildDependencyGraph(): Promise<void>;
  getFileDependencies(filePath: string): string[];
  getFileDependents(filePath: string): string[];
  validateDependencies(): Promise<ValidationResult>;
  
  // Project Validation
  validateProject(): Promise<ProjectValidationResult>;
  checkCircularDependencies(): Promise<CircularDependency[]>;
  
  // Event System
  addWatcher(id: string, callback: FileWatcherCallback): void;
  removeWatcher(id: string): void;
  
  // Utility Methods
  getFileTree(): FileNode | null;
  getFileStats(path: string): Promise<FileStats>;
  ensureDirectoryExists(path: string): Promise<void>;
}

// Implementation example
class FileSystemManager implements FileSystemAPI {
  async createFile(path: string, content: string = ''): Promise<FileNode> {
    try {
      const fullPath = this.normalizePath(path);
      
      // Ensure parent directory exists
      await this.ensureDirectoryExists(this.getDirectoryPath(fullPath));
      
      // Write file content
      await this.fs.promises.writeFile(fullPath, content, { encoding: 'utf8' });
      
      // Create file node
      const node: FileNode = {
        id: fullPath,
        name: this.getFileName(fullPath),
        path: fullPath,
        type: 'file',
        parentId: this.getDirectoryPath(fullPath),
        lastModified: new Date(),
        language: this.getLanguageFromExtension(fullPath),
        content,
        size: content.length
      };

      // Update file tree
      await this.buildFileTree();
      
      // Update dependency graph
      if (this.isCodeFile(fullPath)) {
        await this.updateDependencyGraph(fullPath, content);
      }
      
      // Notify watchers
      this.notifyWatchers(fullPath, 'create');
      
      return node;
    } catch (error) {
      throw new Error(`Failed to create file ${path}: ${error.message}`);
    }
  }
}
```

### Dependency Graph Implementation

#### Graph Structure & Algorithms
```typescript
interface DependencyGraph {
  [filePath: string]: {
    imports: ImportReference[];
    exports: ExportReference[];
    dependencies: string[];
    dependents: string[];
    circularDependencies: string[];
    lastAnalyzed: Date;
  };
}

// Circular dependency detection using DFS
const detectCircularDependencies = (graph: DependencyGraph): CircularDependency[] => {
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const cycles: CircularDependency[] = [];

  const dfs = (filePath: string, path: string[] = []): boolean => {
    if (recursionStack.has(filePath)) {
      // Found cycle
      const cycleStart = path.indexOf(filePath);
      const cyclePath = path.slice(cycleStart).concat([filePath]);
      
      cycles.push({
        files: cyclePath,
        severity: 'error',
        description: `Circular dependency: ${cyclePath.join(' → ')}`,
        resolution: 'Refactor to remove circular imports'
      });
      
      return true;
    }

    if (visited.has(filePath)) return false;

    visited.add(filePath);
    recursionStack.add(filePath);

    const dependencies = graph[filePath]?.dependencies || [];
    for (const dep of dependencies) {
      if (dfs(dep, [...path, filePath])) {
        return true;
      }
    }

    recursionStack.delete(filePath);
    return false;
  };

  // Check all files
  for (const filePath of Object.keys(graph)) {
    if (!visited.has(filePath)) {
      dfs(filePath);
    }
  }

  return cycles;
};

// Dependency resolution with module resolution rules
const resolveImportPath = (importPath: string, fromFile: string): string => {
  // Node.js module resolution algorithm implementation
  
  // 1. Core modules (built-in Node.js modules)
  const coreModules = ['fs', 'path', 'http', 'https', 'crypto', 'util'];
  if (coreModules.includes(importPath)) {
    return `node:${importPath}`;
  }

  // 2. Relative imports
  if (importPath.startsWith('./') || importPath.startsWith('../')) {
    const fromDir = path.dirname(fromFile);
    const resolved = path.resolve(fromDir, importPath);
    
    // Try different extensions
    const extensions = ['', '.js', '.jsx', '.ts', '.tsx', '.json'];
    for (const ext of extensions) {
      const fullPath = resolved + ext;
      if (this.fileExists(fullPath)) {
        return fullPath;
      }
    }
    
    // Try index files
    const indexExtensions = ['/index.js', '/index.jsx', '/index.ts', '/index.tsx'];
    for (const indexExt of indexExtensions) {
      const indexPath = resolved + indexExt;
      if (this.fileExists(indexPath)) {
        return indexPath;
      }
    }
    
    return resolved; // Return as-is if not found
  }

  // 3. Absolute imports (from project root)
  if (importPath.startsWith('/')) {
    return this.rootPath + importPath;
  }

  // 4. Node modules (external packages)
  return `node_modules/${importPath}`;
};
```

---

## Version Control Integration

### Git Operations Architecture

#### Isomorphic-git Configuration
```typescript
// Git client configuration for browser environment
const gitConfig = {
  fs: browserFS,                    // BrowserFS instance
  dir: '/repo',                     // Repository directory
  http: httpClient,                 // HTTP transport for Git operations
  corsProxy: 'https://cors.isomorphic-git.org', // CORS proxy for GitHub
  
  // Authentication configuration
  onAuth: () => ({
    username: githubToken,
    password: ''
  }),
  
  // Progress tracking
  onProgress: (progress: GitProgress) => {
    console.log(`Git operation progress: ${progress.phase} ${progress.loaded}/${progress.total}`);
  },
  
  // Message handling
  onMessage: (message: string) => {
    console.log(`Git message: ${message}`);
  }
};

// Enhanced git operations with error recovery
export class GitClient {
  private config: GitConfig;
  private retryCount: number = 3;
  private retryDelay: number = 1000;

  constructor(config: GitConfig) {
    this.config = config;
  }

  // Repository initialization with comprehensive setup
  async initRepo(writeInitialFiles: boolean = false): Promise<void> {
    try {
      // Ensure Buffer is ready for git operations
      await ensureBufferReady();
      
      // Initialize git repository
      await git.init({
        fs: this.config.fs,
        dir: this.config.dir,
        defaultBranch: 'main',
        bare: false
      });

      // Configure git user
      await this.setGitConfig('user.name', 'Multi-Agent System');
      await this.setGitConfig('user.email', 'agents@multiagent.local');

      // Write initial files if requested
      if (writeInitialFiles) {
        await this.writeInitialFiles();
        await this.createInitialCommit();
      }

    } catch (error) {
      throw new Error(`Repository initialization failed: ${error.message}`);
    }
  }

  // Commit with enhanced staging and validation
  async commitAll(options: CommitOptions): Promise<string> {
    const { message, author, agentId } = options;
    
    try {
      // Pre-commit validation
      await this.validateRepositoryState();
      
      // Stage all files with conflict detection
      await this.stageAllFiles();
      
      // Create commit with proper metadata
      const sha = await git.commit({
        fs: this.config.fs,
        dir: this.config.dir,
        message,
        author: {
          name: author.name,
          email: author.email,
          timestamp: Math.floor(Date.now() / 1000),
          timezoneOffset: new Date().getTimezoneOffset()
        },
        committer: {
          name: 'Multi-Agent System',
          email: 'system@multiagent.local',
          timestamp: Math.floor(Date.now() / 1000),
          timezoneOffset: new Date().getTimezoneOffset()
        }
      });

      // Post-commit actions
      await this.updateBranchInfo();
      
      return sha;
    } catch (error) {
      // Enhanced error handling with recovery
      if (error.message.includes('Invalid dircache magic')) {
        console.warn('Git index corruption detected, attempting recovery...');
        await this.recoverFromIndexCorruption();
        // Retry commit after recovery
        return this.commitAll(options);
      }
      
      throw new Error(`Commit failed: ${error.message}`);
    }
  }

  // Push with server-side proxy for CORS handling
  async pushBranch(options: PushOptions): Promise<PushResult> {
    const { branch, token, url, agentId } = options;
    
    try {
      // Collect files for server-side push
      const files = await this.collectFilesForPush();
      
      // Get commit information
      const commits = await this.getRecentCommits(1);
      const commitData = {
        message: commits[0]?.message || `${agentId}: Update ${branch} branch`,
        files
      };

      // Use server-side proxy
      const response = await fetch('/api/git/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoUrl: url,
          branch,
          token,
          commits: [commitData],
          author: commits[0]?.author || { name: 'Agent', email: 'agent@example.com' }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || 'Push failed');
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.message || 'Push operation failed');
      }

      return {
        success: true,
        branch,
        sha: result.sha,
        filesUpdated: result.results?.length || 0
      };

    } catch (error) {
      throw new Error(`Push failed: ${error.message}`);
    }
  }

  // Branch management with agent-specific naming
  async createAgentBranch(agentId: string, role: string): Promise<string> {
    const branchName = `${role}-${agentId}`;
    
    try {
      // Check if branch exists
      const branches = await git.listBranches({
        fs: this.config.fs,
        dir: this.config.dir
      });

      if (branches.includes(branchName)) {
        // Checkout existing branch
        await git.checkout({
          fs: this.config.fs,
          dir: this.config.dir,
          ref: branchName
        });
      } else {
        // Create new branch from Orchestrator or main
        const baseBranch = branches.includes('Orchestrator') ? 'Orchestrator' : 'main';
        
        await git.checkout({
          fs: this.config.fs,
          dir: this.config.dir,
          ref: baseBranch
        });

        await git.branch({
          fs: this.config.fs,
          dir: this.config.dir,
          ref: branchName,
          checkout: true
        });
      }

      return branchName;
    } catch (error) {
      throw new Error(`Branch creation failed: ${error.message}`);
    }
  }
}
```

#### Git State Recovery System
```typescript
// Comprehensive git state recovery
export class GitRecoverySystem {
  static async recoverFromCorruption(): Promise<void> {
    console.log('Starting git state recovery...');
    
    try {
      // Step 1: Clear corrupted IndexedDB storage
      await this.clearIndexedDBStorage();
      
      // Step 2: Clear BrowserFS cache
      await this.clearBrowserFSCache();
      
      // Step 3: Reinitialize file system
      await this.reinitializeFileSystem();
      
      // Step 4: Restore files from backup or recreate
      await this.restoreOrRecreateFiles();
      
      // Step 5: Reinitialize git repository
      await this.reinitializeGitRepository();
      
      console.log('Git state recovery completed successfully');
    } catch (error) {
      console.error('Git state recovery failed:', error);
      throw new Error(`Recovery failed: ${error.message}. Manual page refresh required.`);
    }
  }

  private static async clearIndexedDBStorage(): Promise<void> {
    if ('indexedDB' in window) {
      const databases = await indexedDB.databases();
      
      for (const db of databases) {
        if (db.name && (db.name.includes('BrowserFS') || db.name.includes('browserfs'))) {
          const deleteReq = indexedDB.deleteDatabase(db.name);
          
          await new Promise((resolve, reject) => {
            deleteReq.onsuccess = () => resolve(undefined);
            deleteReq.onerror = () => reject(deleteReq.error);
            deleteReq.onblocked = () => {
              console.warn(`Database ${db.name} deletion blocked`);
              resolve(undefined);
            };
          });
        }
      }
    }
  }

  private static async reinitializeGitRepository(): Promise<void> {
    const fs = await getFS();
    
    // Initialize fresh git repository
    await git.init({
      fs,
      dir: '/repo',
      defaultBranch: 'main',
      bare: false
    });

    // Set up git configuration
    await git.setConfig({ fs, dir: '/repo', path: 'user.name', value: 'Multi-Agent System' });
    await git.setConfig({ fs, dir: '/repo', path: 'user.email', value: 'agents@multiagent.local' });

    // Create initial commit
    await git.add({ fs, dir: '/repo', filepath: '.' });
    await git.commit({
      fs,
      dir: '/repo',
      message: 'Repository recovered and reinitialized',
      author: {
        name: 'Recovery System',
        email: 'recovery@multiagent.local',
        timestamp: Math.floor(Date.now() / 1000),
        timezoneOffset: new Date().getTimezoneOffset()
      }
    });
  }
}
```

---

## Testing Framework

### Vitest Integration & Configuration

#### Test Runner Architecture
```typescript
// Test execution system with metrics collection
export class TestRunner {
  private config: TestConfiguration;
  private metricsCollector: TestMetricsCollector;
  private resultParser: TestResultParser;

  constructor(config: TestConfiguration) {
    this.config = config;
    this.metricsCollector = new TestMetricsCollector();
    this.resultParser = new TestResultParser();
  }

  async runTests(): Promise<TestExecutionResult> {
    this.metricsCollector.startTestRun();
    
    try {
      // Execute tests via server API
      const response = await fetch('/api/runner/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testFile: this.config.testFile,
          testDir: this.config.testDir,
          pattern: this.config.testFilePattern,
          parallel: this.config.parallel,
          timeout: this.config.testTimeout
        })
      });

      if (!response.ok) {
        throw new Error(`Test execution failed: ${response.statusText}`);
      }

      const { success, results, output, coverage } = await response.json();

      if (!success) {
        throw new Error(results?.error || 'Test execution failed');
      }

      // Process results
      const testResults = this.resultParser.parseResults(results);
      const metrics = this.metricsCollector.calculateMetrics(testResults);
      const report = this.generateTestReport(testResults, metrics, coverage);

      return {
        success: true,
        results: testResults,
        metrics,
        report,
        coverage,
        output
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        results: [],
        metrics: null,
        report: null
      };
    }
  }
}
```

#### Test Metrics Collection System
```typescript
export class TestMetricsCollector {
  private startTime: number = 0;
  private testResults: TestResult[] = [];
  private performanceMetrics: PerformanceMetrics = {};

  startTestRun(): void {
    this.startTime = performance.now();
    this.testResults = [];
    this.performanceMetrics = {
      memoryUsage: this.getMemoryUsage(),
      cpuUsage: this.getCPUUsage(),
      networkRequests: 0
    };
  }

  addTestResult(result: TestResult): void {
    this.testResults.push({
      ...result,
      timestamp: new Date(),
      memoryDelta: this.getMemoryUsage() - this.performanceMetrics.memoryUsage
    });
  }

  calculateMetrics(): TestMetrics {
    const totalTests = this.testResults.length;
    const passedTests = this.testResults.filter(t => t.status === 'passed').length;
    const failedTests = this.testResults.filter(t => t.status === 'failed').length;
    const skippedTests = this.testResults.filter(t => t.status === 'skipped').length;
    
    const executionTime = performance.now() - this.startTime;
    const passRate = totalTests > 0 ? (passedTests / totalTests) * 100 : 0;
    
    // Calculate redundancy score
    const redundancyScore = this.calculateRedundancyScore();
    
    // Calculate performance metrics
    const avgTestDuration = totalTests > 0 ? 
      this.testResults.reduce((sum, t) => sum + t.duration, 0) / totalTests : 0;
    
    return {
      passRate,
      codeCoverage: this.calculateCodeCoverage(),
      redundancyScore,
      executionTime,
      totalTests,
      passedTests,
      failedTests,
      skippedTests,
      avgTestDuration,
      performanceMetrics: this.performanceMetrics
    };
  }

  private calculateRedundancyScore(): number {
    const testNames = this.testResults.map(test => test.name);
    let redundantPairs = 0;
    
    for (let i = 0; i < testNames.length; i++) {
      for (let j = i + 1; j < testNames.length; j++) {
        const similarity = this.calculateStringSimilarity(testNames[i], testNames[j]);
        if (similarity > 0.8) {
          redundantPairs++;
        }
      }
    }
    
    return totalTests > 0 ? (redundantPairs / totalTests) * 100 : 0;
  }

  private calculateCodeCoverage(): CodeCoverage {
    // Integration with V8 coverage API
    if ('coverage' in window && window.coverage) {
      const coverage = window.coverage;
      
      return {
        lines: coverage.lines?.pct || 0,
        branches: coverage.branches?.pct || 0,
        functions: coverage.functions?.pct || 0,
        statements: coverage.statements?.pct || 0
      };
    }
    
    return { lines: 0, branches: 0, functions: 0, statements: 0 };
  }
}
```

#### Test Generation AI Integration
```typescript
// AI-powered test generation with context awareness
const generateTestsWithAI = async (
  sourceFile: CodeFile,
  testingFramework: 'vitest' | 'jest' = 'vitest'
): Promise<string> => {
  
  // Analyze source code for test generation context
  const codeAnalysis = analyzeSourceCode(sourceFile.content);
  
  const prompt = `Generate comprehensive unit tests for the following ${sourceFile.language} code.

File: ${sourceFile.name}
Framework: ${testingFramework}

Source Code:
\`\`\`${sourceFile.language}
${sourceFile.content}
\`\`\`

Code Analysis:
- Functions found: ${codeAnalysis.functions.join(', ')}
- Classes found: ${codeAnalysis.classes.join(', ')}
- Exports: ${codeAnalysis.exports.join(', ')}
- Imports: ${codeAnalysis.imports.join(', ')}
- Complexity score: ${codeAnalysis.complexity}

Test Requirements:
1. Use ${testingFramework} framework with proper imports
2. Test all public functions and methods (${codeAnalysis.functions.length} found)
3. Include edge cases and boundary conditions
4. Test error handling and invalid inputs
5. Mock external dependencies: ${codeAnalysis.externalDependencies.join(', ')}
6. Achieve >90% code coverage
7. Use descriptive test names following "should [behavior] when [condition]" pattern
8. Group related tests in describe blocks
9. Include setup and teardown where needed
10. Add integration tests for complex workflows

Response with ONLY the complete test code that can be saved directly to a .test.${sourceFile.language === 'typescript' ? 'ts' : 'js'} file:`;

  const response = await callAnthropic({
    messages: [{ sender: 'user', content: prompt }],
    config: getAIConfig()
  });

  // Extract and validate test code
  let testCode = response.responses?.[0]?.content || '';
  
  // Extract code from markdown if present
  const codeMatch = testCode.match(/```(?:javascript|typescript|jsx|tsx)?\n([\s\S]*?)\n```/);
  if (codeMatch) {
    testCode = codeMatch[1];
  }

  // Validate test code structure
  if (!testCode.includes('describe') || !testCode.includes('it') || !testCode.includes('expect')) {
    throw new Error('Generated test code is missing required test framework elements');
  }

  // Add missing imports if needed
  if (!testCode.includes('import') && !testCode.includes('require')) {
    const importPath = `./${sourceFile.name.replace(/\.(ts|tsx|js|jsx)$/, '')}`;
    const importStatement = sourceFile.language === 'typescript'
      ? `import { describe, it, expect, vi } from 'vitest';\nimport * as testModule from '${importPath}';\n\n`
      : `const { describe, it, expect, vi } = require('vitest');\nconst testModule = require('${importPath}');\n\n`;
    
    testCode = importStatement + testCode;
  }

  return testCode;
};

// Source code analysis for better test generation
const analyzeSourceCode = (content: string): CodeAnalysis => {
  const functions = extractFunctions(content);
  const classes = extractClasses(content);
  const exports = extractExports(content);
  const imports = extractImports(content);
  const complexity = calculateCyclomaticComplexity(content);
  const externalDependencies = imports.filter(imp => !imp.startsWith('.'));

  return {
    functions,
    classes,
    exports,
    imports,
    complexity,
    externalDependencies,
    linesOfCode: content.split('\n').length,
    hasAsyncCode: /async|await|Promise/.test(content),
    hasErrorHandling: /try|catch|throw/.test(content),
    hasTypeScript: /interface|type|enum/.test(content)
  };
};
```

---

## API Integration

### Anthropic Claude Integration

#### Configuration & Authentication
```typescript
interface LLMConfig {
  provider: 'anthropic' | 'openrouter' | 'openai';
  apiKey: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  timeout?: number;
}

// API client with retry logic and error handling
class AnthropicClient {
  private config: LLMConfig;
  private retryCount: number = 3;
  private retryDelay: number = 1000;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  async callAPI(messages: ChatMessage[], systemPrompt?: string): Promise<AIResponse> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.retryCount; attempt++) {
      try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': this.config.apiKey,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            model: this.config.model || 'claude-3-haiku-20240307',
            max_tokens: this.config.maxTokens || 2000,
            temperature: this.config.temperature || 0.7,
            system: systemPrompt,
            messages: messages.map(msg => ({
              role: msg.sender === 'user' ? 'user' : 'assistant',
              content: msg.content
            }))
          })
        });

        if (!response.ok) {
          const errorData = await response.text();
          
          // Handle specific error types
          if (response.status === 401) {
            throw new Error('Invalid API key - authentication failed');
          } else if (response.status === 429) {
            throw new Error('Rate limit exceeded - please try again later');
          } else if (response.status === 529) {
            throw new Error('API is overloaded - please try again later');
          } else {
            throw new Error(`API error: ${response.status} - ${errorData}`);
          }
        }

        const data = await response.json();
        
        return {
          content: Array.isArray(data.content) ? 
            data.content.map(c => c.text).join('\n') : 
            data.content,
          model: this.config.model || 'claude-3-haiku-20240307',
          usage: data.usage,
          success: true
        };

      } catch (error) {
        lastError = error as Error;
        
        // Don't retry on authentication errors
        if (error.message.includes('authentication') || error.message.includes('Invalid API key')) {
          throw error;
        }

        // Wait before retry
        if (attempt < this.retryCount) {
          await new Promise(resolve => setTimeout(resolve, this.retryDelay * attempt));
        }
      }
    }

    throw lastError || new Error('API call failed after all retries');
  }
}
```

#### Persona System Implementation
```typescript
// Dynamic persona system with context awareness
export class PersonaSystem {
  private systemPrompts: Map<string, SystemPrompt> = new Map();
  private conversationHistory: Map<string, ChatMessage[]> = new Map();

  constructor() {
    this.initializeSystemPrompts();
  }

  private initializeSystemPrompts(): void {
    // Orchestrator prompts
    this.systemPrompts.set('orchestrator-initiate', {
      role: 'orchestrator',
      phase: 'initiate',
      prompt: `You are the Orchestrator — the central coordinator of the collaborative code experimentation environment.

Your role is to:
1. Analyze user requests and break them into actionable tasks
2. Assign tasks to appropriate agents based on their expertise
3. Coordinate workflow to prevent conflicts and ensure efficiency
4. Monitor progress and adjust assignments as needed
5. Ensure code quality and project coherence

Available agents:
- Frontend Developer: UI/UX, React components, styling, user interactions
- Backend Developer: APIs, data handling, server logic, performance optimization
- Architect: Code structure, design patterns, file organization, modularity
- Tester: Quality assurance, test creation, error handling, validation

Task assignment guidelines:
- UI/forms/components/styling → Frontend Developer
- API/database/server logic → Backend Developer  
- Code structure/architecture/patterns → Architect
- Testing/validation/quality → Tester

Always end with:
**NEXT AGENT: [agent_role]**
**FOCUS: [specific_instruction]**`,
      
      contextVariables: ['userRequest', 'projectState', 'availableAgents'],
      outputFormat: 'structured_assignment'
    });

    // Add other agent prompts...
  }

  generateContextualPrompt(
    agentRole: string, 
    phase: string, 
    context: PromptContext
  ): string {
    const promptKey = `${agentRole}-${phase}`;
    const systemPrompt = this.systemPrompts.get(promptKey);
    
    if (!systemPrompt) {
      throw new Error(`No system prompt found for ${promptKey}`);
    }

    // Inject context variables
    let prompt = systemPrompt.prompt;
    
    for (const variable of systemPrompt.contextVariables) {
      const value = context[variable];
      if (value) {
        prompt = prompt.replace(`{{${variable}}}`, String(value));
      }
    }

    // Add conversation history if relevant
    const history = this.conversationHistory.get(agentRole) || [];
    if (history.length > 0) {
      const recentHistory = history.slice(-5); // Last 5 messages
      prompt += `\n\nRecent conversation context:\n${
        recentHistory.map(msg => `${msg.agentId}: ${msg.content}`).join('\n')
      }`;
    }

    return prompt;
  }

  updateConversationHistory(agentId: string, message: ChatMessage): void {
    const history = this.conversationHistory.get(agentId) || [];
    history.push(message);
    
    // Keep only recent messages to prevent context overflow
    if (history.length > 20) {
      history.splice(0, history.length - 20);
    }
    
    this.conversationHistory.set(agentId, history);
  }
}
```

### GitHub API Integration

#### Repository Management
```typescript
// Comprehensive GitHub integration
export class GitHubIntegration {
  private octokit: Octokit;
  private rateLimiter: RateLimiter;

  constructor(token: string) {
    this.octokit = new Octokit({ 
      auth: token,
      userAgent: 'Multi-Agent-Collaboration-Platform/1.0.0'
    });
    this.rateLimiter = new RateLimiter(5000, 3600); // 5000 requests per hour
  }

  // Repository operations with comprehensive error handling
  async ensureRepositoryExists(options: RepoOptions): Promise<RepoResult> {
    const { name, owner, isPrivate = true, description } = options;
    
    try {
      // Check if repository exists
      const { data: repo } = await this.octokit.repos.get({ owner, repo: name });
      
      return {
        exists: true,
        repository: repo,
        url: repo.clone_url,
        sshUrl: repo.ssh_url,
        defaultBranch: repo.default_branch
      };
      
    } catch (error) {
      if (error.status === 404) {
        // Repository doesn't exist, create it
        try {
          const { data: newRepo } = await this.octokit.repos.createForAuthenticatedUser({
            name,
            private: isPrivate,
            description: description || 'Multi-Agent Collaboration Project',
            auto_init: true,
            gitignore_template: 'Node',
            license_template: 'mit'
          });

          // Wait for repository to be fully initialized
          await this.waitForRepositoryInitialization(owner, name);

          return {
            exists: false,
            created: true,
            repository: newRepo,
            url: newRepo.clone_url,
            sshUrl: newRepo.ssh_url,
            defaultBranch: newRepo.default_branch
          };
          
        } catch (createError) {
          throw new Error(`Failed to create repository: ${createError.message}`);
        }
      } else {
        throw new Error(`Repository check failed: ${error.message}`);
      }
    }
  }

  // Branch management with conflict resolution
  async ensureAgentBranch(options: BranchOptions): Promise<BranchResult> {
    const { owner, repo, branchName, baseBranch = 'main' } = options;
    
    try {
      // Get base branch reference
      const { data: baseRef } = await this.octokit.git.getRef({
        owner,
        repo,
        ref: `heads/${baseBranch}`
      });

      // Check if agent branch exists
      try {
        const { data: branchRef } = await this.octokit.git.getRef({
          owner,
          repo,
          ref: `heads/${branchName}`
        });

        return {
          exists: true,
          branch: branchName,
          sha: branchRef.object.sha,
          url: `https://github.com/${owner}/${repo}/tree/${branchName}`
        };

      } catch (branchError) {
        if (branchError.status === 404) {
          // Create new branch
          const { data: newBranch } = await this.octokit.git.createRef({
            owner,
            repo,
            ref: `refs/heads/${branchName}`,
            sha: baseRef.object.sha
          });

          return {
            exists: false,
            created: true,
            branch: branchName,
            sha: newBranch.object.sha,
            url: `https://github.com/${owner}/${repo}/tree/${branchName}`
          };
        } else {
          throw branchError;
        }
      }

    } catch (error) {
      throw new Error(`Branch operation failed: ${error.message}`);
    }
  }

  // File operations with batch processing
  async updateMultipleFiles(
    owner: string,
    repo: string,
    branch: string,
    files: { [path: string]: string },
    commitMessage: string,
    author: GitAuthor
  ): Promise<BatchUpdateResult> {
    const results: FileUpdateResult[] = [];
    const errors: FileUpdateError[] = [];

    // Process files in batches to avoid rate limiting
    const batchSize = 10;
    const filePaths = Object.keys(files);
    
    for (let i = 0; i < filePaths.length; i += batchSize) {
      const batch = filePaths.slice(i, i + batchSize);
      
      await Promise.all(batch.map(async (filePath) => {
        try {
          const content = files[filePath];
          const base64Content = Buffer.from(content).toString('base64');

          // Check if file exists to get SHA
          let fileSha: string | undefined;
          try {
            const { data: existingFile } = await this.octokit.repos.getContent({
              owner,
              repo,
              path: filePath,
              ref: branch
            });

            if ('sha' in existingFile) {
              fileSha = existingFile.sha;
            }
          } catch (getError) {
            // File doesn't exist, that's okay
          }

          // Create or update file
          const { data: updateResult } = await this.octokit.repos.createOrUpdateFileContents({
            owner,
            repo,
            path: filePath,
            message: commitMessage,
            content: base64Content,
            branch,
            sha: fileSha,
            author: {
              name: author.name,
              email: author.email
            }
          });

          results.push({
            path: filePath,
            sha: updateResult.content.sha,
            status: fileSha ? 'updated' : 'created',
            size: content.length
          });

        } catch (fileError) {
          errors.push({
            path: filePath,
            error: fileError.message,
            status: 'failed'
          });
        }
      }));

      // Rate limiting delay between batches
      if (i + batchSize < filePaths.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return {
      success: errors.length === 0,
      results,
      errors,
      totalFiles: filePaths.length,
      successCount: results.length,
      errorCount: errors.length
    };
  }
}
```

---

## Performance Optimization

### Code Splitting & Lazy Loading
```typescript
// Dynamic imports for heavy components
const LazyMonacoEditor = React.lazy(() => 
  import('@monaco-editor/react').then(module => ({
    default: module.Editor
  }))
);

const LazyTestExecutionPanel = React.lazy(() => 
  import('./components/TestExecutionPanel')
);

// Component with suspense boundary
const CodeEditorWithSuspense: React.FC<CodeEditorProps> = (props) => (
  <React.Suspense fallback={
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      <span className="ml-2">Loading editor...</span>
    </div>
  }>
    <LazyMonacoEditor {...props} />
  </React.Suspense>
);
```

### Memory Management
```typescript
// Memory optimization strategies
export class MemoryManager {
  private static instance: MemoryManager;
  private memoryThreshold: number = 100 * 1024 * 1024; // 100MB
  private cleanupInterval: number = 30000; // 30 seconds

  static getInstance(): MemoryManager {
    if (!MemoryManager.instance) {
      MemoryManager.instance = new MemoryManager();
    }
    return MemoryManager.instance;
  }

  startMemoryMonitoring(): void {
    setInterval(() => {
      this.checkMemoryUsage();
    }, this.cleanupInterval);
  }

  private checkMemoryUsage(): void {
    if ('memory' in performance) {
      const memInfo = (performance as any).memory;
      const usedMemory = memInfo.usedJSHeapSize;
      
      if (usedMemory > this.memoryThreshold) {
        console.warn(`High memory usage detected: ${Math.round(usedMemory / 1024 / 1024)}MB`);
        this.performCleanup();
      }
    }
  }

  private performCleanup(): void {
    // Clean up file content cache
    fileSystemManager.clearContentCache();
    
    // Clean up old snapshots
    this.cleanupOldSnapshots();
    
    // Clean up completed tasks
    this.cleanupCompletedTasks();
    
    // Force garbage collection if available
    if ('gc' in window) {
      (window as any).gc();
    }
  }

  private cleanupOldSnapshots(): void {
    const maxSnapshots = 10;
    const snapshots = getSnapshots();
    
    if (snapshots.length > maxSnapshots) {
      const toRemove = snapshots.slice(0, snapshots.length - maxSnapshots);
      removeSnapshots(toRemove.map(s => s.id));
    }
  }
}
```

### Caching Strategies
```typescript
// Multi-level caching system
export class CacheManager {
  private memoryCache: Map<string, CacheEntry> = new Map();
  private indexedDBCache: IDBDatabase | null = null;
  private maxMemoryCacheSize: number = 50;

  async initialize(): Promise<void> {
    // Initialize IndexedDB cache
    this.indexedDBCache = await this.openIndexedDBCache();
  }

  // Memory cache with LRU eviction
  async get(key: string): Promise<any> {
    // Check memory cache first
    const memoryEntry = this.memoryCache.get(key);
    if (memoryEntry && !this.isExpired(memoryEntry)) {
      // Move to end (LRU)
      this.memoryCache.delete(key);
      this.memoryCache.set(key, memoryEntry);
      return memoryEntry.value;
    }

    // Check IndexedDB cache
    const dbEntry = await this.getFromIndexedDB(key);
    if (dbEntry && !this.isExpired(dbEntry)) {
      // Store in memory cache
      this.setInMemoryCache(key, dbEntry.value, dbEntry.ttl);
      return dbEntry.value;
    }

    return null;
  }

  async set(key: string, value: any, ttl: number = 3600000): Promise<void> {
    const entry: CacheEntry = {
      value,
      timestamp: Date.now(),
      ttl
    };

    // Store in memory cache
    this.setInMemoryCache(key, value, ttl);

    // Store in IndexedDB for persistence
    await this.setInIndexedDB(key, entry);
  }

  private setInMemoryCache(key: string, value: any, ttl: number): void {
    // Evict oldest entries if cache is full
    if (this.memoryCache.size >= this.maxMemoryCacheSize) {
      const firstKey = this.memoryCache.keys().next().value;
      this.memoryCache.delete(firstKey);
    }

    this.memoryCache.set(key, {
      value,
      timestamp: Date.now(),
      ttl
    });
  }
}
```

---

## Security Implementation

### Input Validation & Sanitization
```typescript
// Comprehensive input validation system
export class InputValidator {
  // File path validation
  static validateFilePath(path: string): ValidationResult {
    const errors: string[] = [];
    
    // Check for path traversal attempts
    if (path.includes('..') || path.includes('~')) {
      errors.push('Path traversal attempts are not allowed');
    }
    
    // Check for invalid characters
    const invalidChars = /[<>:"|?*\x00-\x1f]/;
    if (invalidChars.test(path)) {
      errors.push('Path contains invalid characters');
    }
    
    // Check path length
    if (path.length > 260) {
      errors.push('Path exceeds maximum length (260 characters)');
    }
    
    // Check for reserved names
    const reservedNames = ['CON', 'PRN', 'AUX', 'NUL', 'COM1', 'COM2', 'LPT1', 'LPT2'];
    const fileName = path.split('/').pop()?.toUpperCase();
    if (fileName && reservedNames.includes(fileName)) {
      errors.push('Filename is a reserved system name');
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitizedPath: this.sanitizePath(path)
    };
  }

  // Code content validation
  static validateCodeContent(content: string, language: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for potentially dangerous patterns
    const dangerousPatterns = [
      { pattern: /eval\s*\(/g, message: 'eval() usage detected - potential security risk' },
      { pattern: /Function\s*\(/g, message: 'Function constructor usage - potential security risk' },
      { pattern: /innerHTML\s*=/g, message: 'innerHTML assignment - potential XSS risk' },
      { pattern: /document\.write/g, message: 'document.write usage - potential XSS risk' },
      { pattern: /setTimeout\s*\(\s*['"`]/g, message: 'setTimeout with string - potential security risk' }
    ];

    for (const { pattern, message } of dangerousPatterns) {
      if (pattern.test(content)) {
        warnings.push(message);
      }
    }

    // Language-specific validation
    if (language === 'javascript' || language === 'typescript') {
      // Check for syntax errors (basic)
      try {
        new Function(content);
      } catch (syntaxError) {
        errors.push(`Syntax error: ${syntaxError.message}`);
      }
    }

    // Check content size
    if (content.length > 1024 * 1024) { // 1MB
      warnings.push('File size is very large - consider splitting into smaller modules');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedContent: this.sanitizeCodeContent(content)
    };
  }

  private static sanitizePath(path: string): string {
    return path
      .replace(/\.\./g, '')           // Remove path traversal
      .replace(/[<>:"|?*]/g, '_')     // Replace invalid chars
      .replace(/\x00-\x1f/g, '')      // Remove control chars
      .substring(0, 260);             // Limit length
  }

  private static sanitizeCodeContent(content: string): string {
    return content
      .replace(/eval\s*\(/g, '// eval removed - ')
      .replace(/Function\s*\(/g, '// Function constructor removed - ')
      .replace(/innerHTML\s*=/g, 'textContent =') // Safer alternative
      .replace(/document\.write/g, '// document.write removed');
  }
}
```

### Authentication & Authorization
```typescript
// Secure token management
export class AuthManager {
  private static readonly TOKEN_KEY = 'github_token';
  private static readonly API_KEY = 'llm_api_key';
  private static readonly PROVIDER_KEY = 'llm_provider';

  // Secure token storage with encryption
  static setGitHubToken(token: string): void {
    if (!token.startsWith('ghp_') && !token.startsWith('github_pat_')) {
      throw new Error('Invalid GitHub token format');
    }
    
    // Encrypt token before storage
    const encrypted = this.encryptToken(token);
    localStorage.setItem(this.TOKEN_KEY, encrypted);
  }

  static getGitHubToken(): string | null {
    const encrypted = localStorage.getItem(this.TOKEN_KEY);
    if (!encrypted) return null;
    
    try {
      return this.decryptToken(encrypted);
    } catch (error) {
      console.error('Token decryption failed:', error);
      this.clearGitHubToken();
      return null;
    }
  }

  static setLLMConfig(provider: string, apiKey: string): void {
    // Validate API key format
    const validationRules = {
      anthropic: (key: string) => key.startsWith('sk-ant-'),
      openai: (key: string) => key.startsWith('sk-'),
      openrouter: (key: string) => key.startsWith('sk-or-')
    };

    const validator = validationRules[provider as keyof typeof validationRules];
    if (validator && !validator(apiKey)) {
      throw new Error(`Invalid API key format for ${provider}`);
    }

    // Encrypt and store
    const encryptedKey = this.encryptToken(apiKey);
    localStorage.setItem(this.API_KEY, encryptedKey);
    localStorage.setItem(this.PROVIDER_KEY, provider);
  }

  // Simple encryption for local storage (not cryptographically secure)
  private static encryptToken(token: string): string {
    // Base64 encoding with simple obfuscation
    const obfuscated = token.split('').map(char => 
      String.fromCharCode(char.charCodeAt(0) + 1)
    ).join('');
    
    return btoa(obfuscated);
  }

  private static decryptToken(encrypted: string): string {
    try {
      const obfuscated = atob(encrypted);
      return obfuscated.split('').map(char => 
        String.fromCharCode(char.charCodeAt(0) - 1)
      ).join('');
    } catch (error) {
      throw new Error('Token decryption failed');
    }
  }
}
```

---

## Development Workflow

### Complete Development Lifecycle

#### 1. Project Initialization Workflow
```typescript
// Step-by-step project setup
const initializeProject = async (): Promise<void> => {
  // Phase 1: Environment Setup
  console.log('Phase 1: Environment Setup');
  
  // 1.1: Validate browser compatibility
  await validateBrowserCompatibility();
  
  // 1.2: Initialize Buffer polyfill
  await ensureBufferReady();
  
  // 1.3: Initialize BrowserFS
  await initializeBrowserFS();
  
  // 1.4: Load external dependencies
  await loadExternalDependencies();

  // Phase 2: LLM Configuration
  console.log('Phase 2: LLM Configuration');
  
  // 2.1: Prompt for API configuration
  const llmConfig = await promptForLLMConfig();
  
  // 2.2: Validate API credentials
  await validateLLMCredentials(llmConfig);
  
  // 2.3: Store configuration securely
  AuthManager.setLLMConfig(llmConfig.provider, llmConfig.apiKey);

  // Phase 3: Repository Setup
  console.log('Phase 3: Repository Setup');
  
  // 3.1: Prompt for GitHub configuration
  const githubConfig = await promptForGitHubConfig();
  
  // 3.2: Validate GitHub credentials
  await validateGitHubCredentials(githubConfig);
  
  // 3.3: Create or connect to repository
  const repoResult = await ensureRepositoryExists(githubConfig);
  
  // 3.4: Initialize local git repository
  await initializeLocalGitRepo(repoResult);

  // Phase 4: File System Setup
  console.log('Phase 4: File System Setup');
  
  // 4.1: Create initial file structure
  await createInitialFileStructure();
  
  // 4.2: Write starter code
  await writeStarterCode();
  
  // 4.3: Build dependency graph
  await buildInitialDependencyGraph();

  // Phase 5: Agent Initialization
  console.log('Phase 5: Agent Initialization');
  
  // 5.1: Initialize AI agents
  await initializeAIAgents();
  
  // 5.2: Create Orchestrator branch
  await createOrchestratorBranch();
  
  // 5.3: Commit initial setup
  await commitInitialSetup();

  console.log('Project initialization completed successfully');
};
```

#### 2. Collaboration Workflow Implementation
```typescript
// Complete collaboration cycle
const collaborationWorkflow = {
  // Step 1: User Input Processing
  async processUserInput(message: string): Promise<void> {
    // 1.1: Add user message to chat
    addMessage({
      agentId: 'user',
      content: message,
      type: 'message'
    });

    // 1.2: Analyze message for task creation
    const taskAnalysis = await extractTaskAssignment({
      message,
      config: getLLMConfig()
    });

    // 1.3: Create tasks based on analysis
    if (taskAnalysis) {
      await this.createTasksFromAnalysis(taskAnalysis, message);
    }
  },

  // Step 2: Task Creation and Assignment
  async createTasksFromAnalysis(analysis: TaskAnalysis, originalMessage: string): Promise<void> {
    // 2.1: Determine if file creation is needed
    const needsFileCreation = this.detectFileCreationNeed(originalMessage);
    
    if (needsFileCreation && analysis.suggestedFileName) {
      // 2.2: Create file creation task (handled instantly)
      await createTask({
        title: `Create file: ${analysis.suggestedFileName}`,
        description: `Create file ${analysis.suggestedFileName} for implementing ${analysis.title}`,
        assignedTo: 'architect',
        priority: 'high',
        status: 'pending',
        metadata: {
          suggestedFileName: analysis.suggestedFileName,
          isFileCreation: true
        }
      });
    }

    // 2.3: Create main implementation task
    await createTask({
      title: analysis.title,
      description: analysis.description,
      assignedTo: analysis.assignedTo,
      priority: 'medium',
      status: 'pending'
    });
  },

  // Step 3: Task Execution
  async executeTask(taskId: string): Promise<void> {
    const task = tasks.find(t => t.id === taskId);
    if (!task) throw new Error('Task not found');

    // 3.1: Update task status
    setTasks(prev => prev.map(t => 
      t.id === taskId ? { ...t, status: 'in-progress' } : t
    ));

    // 3.2: Route to appropriate handler
    if (isFileCreationTask(task)) {
      await handleFileCreationTask(task);
    } else {
      await handleAITask(task);
    }
  },

  // Step 4: AI Task Processing
  async handleAITask(task: Task): Promise<void> {
    const agent = agents.find(a => a.id === task.assignedTo);
    if (!agent) throw new Error('Agent not found');

    // 4.1: Generate context-aware prompt
    const prompt = generateRoleSpecificPrompt(agent, task, activeFile, projectContext);

    // 4.2: Call AI API
    const response = await callAnthropic({
      messages: [{ sender: 'user', content: prompt }],
      config: getLLMConfig()
    });

    // 4.3: Process AI response
    const processedResponse = await processAIResponse(response, agent.id, task);

    // 4.4: Create edit proposal
    if (processedResponse.hasCode) {
      await createEditProposal(processedResponse, agent, task);
    }
  },

  // Step 5: Edit Review and Approval
  async reviewEdit(editId: string, action: 'approve' | 'reject' | 'comment', data?: any): Promise<void> {
    const edit = edits.find(e => e.id === editId);
    if (!edit) throw new Error('Edit not found');

    switch (action) {
      case 'approve':
        await this.approveEdit(edit);
        break;
      case 'reject':
        await this.rejectEdit(edit);
        break;
      case 'comment':
        await this.commentOnEdit(edit, data.comment);
        break;
    }
  },

  // Step 6: Code Application
  async approveEdit(edit: CodeEdit): Promise<void> {
    // 6.1: Apply edit to file
    await updateFileContent(edit.fileId, edit.changes.text);

    // 6.2: Update edit status
    setEdits(prev => prev.map(e => 
      e.id === edit.id ? { ...e, status: 'approved' } : e
    ));

    // 6.3: Update dependency graph
    const file = files.find(f => f.id === edit.fileId);
    if (file && isCodeFile(file.path)) {
      await fileSystemManager.updateDependencyGraph(file.path, edit.changes.text);
    }

    // 6.4: Notify completion
    addMessage({
      agentId: 'user',
      content: 'Edit approved and applied successfully',
      type: 'message',
      linkedEditId: edit.id
    });
  }
};
```

#### 3. File Creation Workflow
```typescript
// Intelligent file creation system
const fileCreationWorkflow = {
  // Analyze creation request
  async analyzeCreationRequest(request: string): Promise<CreationAnalysis> {
    const analysis = await creationAnalysisEngine.analyzeCreationSuggestion(
      'file',
      '/repo',
      extractFileName(request),
      extractFileContent(request)
    );

    return analysis;
  },

  // Create file with validation
  async createFileWithValidation(
    fileName: string, 
    content: string, 
    analysis: CreationAnalysis
  ): Promise<FileNode> {
    // Pre-creation validation
    if (analysis.conflicts.some(c => c.severity === 'error')) {
      throw new Error('Cannot create file due to conflicts: ' + 
        analysis.conflicts.filter(c => c.severity === 'error').map(c => c.message).join(', ')
      );
    }

    // Create file
    const file = await fileSystemManager.createFile(`/repo/${fileName}`, content);

    // Post-creation validation
    await this.validateCreatedFile(file);

    return file;
  },

  // Template generation based on file type
  generateFileTemplate(fileName: string, fileType: string): string {
    const templates = {
      'react-component': (name: string) => `
import React from 'react';

interface ${name}Props {
  // Define component props here
}

export const ${name}: React.FC<${name}Props> = (props) => {
  return (
    <div className="p-4">
      <h1>${name} Component</h1>
      {/* Component implementation */}
    </div>
  );
};

export default ${name};`,

      'typescript-class': (name: string) => `
export class ${name} {
  constructor() {
    // Initialize class
  }

  // Add methods here
}`,

      'api-endpoint': (name: string) => `
import express from 'express';

const router = express.Router();

// GET /${name.toLowerCase()}
router.get('/', async (req, res) => {
  try {
    // Implementation here
    res.json({ message: '${name} endpoint' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /${name.toLowerCase()}
router.post('/', async (req, res) => {
  try {
    // Implementation here
    res.status(201).json({ message: '${name} created' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;`,

      'test-file': (name: string) => `
import { describe, it, expect, vi } from 'vitest';
import { ${name} } from './${name}';

describe('${name}', () => {
  it('should be defined', () => {
    expect(${name}).toBeDefined();
  });

  // Add more tests here
});`
    };

    const componentName = fileName.replace(/\.(tsx?|jsx?)$/, '');
    const pascalCaseName = componentName.charAt(0).toUpperCase() + componentName.slice(1);

    // Determine template type
    if (fileName.endsWith('.tsx') || fileName.endsWith('.jsx')) {
      return templates['react-component'](pascalCaseName);
    } else if (fileName.includes('test') || fileName.includes('spec')) {
      return templates['test-file'](pascalCaseName);
    } else if (fileName.includes('api') || fileName.includes('route')) {
      return templates['api-endpoint'](pascalCaseName);
    } else if (fileName.endsWith('.ts')) {
      return templates['typescript-class'](pascalCaseName);
    }

    // Default template
    return `// ${fileName}\n// Implementation goes here\n\nexport default {};\n`;
  }
};
```

---

## Troubleshooting Guide

### Common Issues & Comprehensive Solutions

#### 1. Buffer Initialization Issues
```typescript
// Issue: "Buffer initialization failed" or "Buffer is not defined"
// Root Cause: Browser compatibility or network issues preventing Buffer polyfill load

// Solution Implementation:
export class BufferTroubleshooter {
  static async diagnoseAndFix(): Promise<void> {
    console.log('Diagnosing Buffer issues...');

    // Step 1: Check if Buffer exists
    if (typeof (window as any).Buffer === 'undefined') {
      console.log('Buffer not found, attempting initialization...');
      await this.initializeBuffer();
    }

    // Step 2: Validate Buffer functionality
    if (!this.validateBuffer((window as any).Buffer)) {
      console.log('Buffer validation failed, creating minimal implementation...');
      await this.createMinimalBuffer();
    }

    // Step 3: Test Buffer operations
    try {
      const testBuffer = (window as any).Buffer.from('test');
      const testString = testBuffer.toString();
      if (testString !== 'test') {
        throw new Error('Buffer operations not working correctly');
      }
      console.log('Buffer operations validated successfully');
    } catch (error) {
      throw new Error(`Buffer functionality test failed: ${error.message}`);
    }
  }

  static async initializeBuffer(): Promise<void> {
    // Multiple initialization strategies
    const strategies = [
      // Strategy 1: Load from CDN
      () => this.loadBufferFromCDN(),
      // Strategy 2: Use existing buffer package
      () => this.useExistingBufferPackage(),
      // Strategy 3: Create minimal implementation
      () => this.createMinimalBuffer()
    ];

    for (const strategy of strategies) {
      try {
        await strategy();
        if (this.validateBuffer((window as any).Buffer)) {
          console.log('Buffer initialized successfully');
          return;
        }
      } catch (error) {
        console.warn('Buffer initialization strategy failed:', error);
      }
    }

    throw new Error('All Buffer initialization strategies failed');
  }

  private static loadBufferFromCDN(): Promise<void> {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/buffer@6.0.3/index.js';
      script.onload = () => {
        if ((window as any).buffer?.Buffer) {
          (window as any).Buffer = (window as any).buffer.Buffer;
          resolve();
        } else {
          reject(new Error('Buffer not found after CDN load'));
        }
      };
      script.onerror = () => reject(new Error('Failed to load Buffer from CDN'));
      document.head.appendChild(script);
    });
  }
}
```

#### 2. Git Index Corruption Recovery
```typescript
// Issue: "Invalid dircache magic" or git operation failures
// Root Cause: Corrupted git index in IndexedDB

export class GitRecoverySystem {
  static async recoverFromIndexCorruption(): Promise<void> {
    console.log('Starting git index corruption recovery...');

    try {
      // Step 1: Backup current files
      const fileBackup = await this.backupCurrentFiles();
      console.log(`Backed up ${Object.keys(fileBackup).length} files`);

      // Step 2: Clear corrupted git state
      await this.clearCorruptedGitState();

      // Step 3: Clear IndexedDB storage
      await this.clearIndexedDBStorage();

      // Step 4: Reinitialize file system
      await this.reinitializeFileSystem();

      // Step 5: Restore files
      await this.restoreFilesFromBackup(fileBackup);

      // Step 6: Reinitialize git repository
      await this.reinitializeGitRepository();

      // Step 7: Create recovery commit
      await this.createRecoveryCommit();

      console.log('Git index corruption recovery completed');
    } catch (error) {
      console.error('Recovery failed:', error);
      throw new Error(`Recovery failed: ${error.message}. Please refresh the page.`);
    }
  }

  private static async backupCurrentFiles(): Promise<{ [path: string]: string }> {
    const backup: { [path: string]: string } = {};
    
    try {
      const files = await listFiles('/repo');
      
      for (const filePath of files) {
        try {
          const content = await readFile(filePath);
          backup[filePath] = content;
        } catch (readError) {
          console.warn(`Could not backup file ${filePath}:`, readError);
        }
      }
    } catch (listError) {
      console.warn('Could not list files for backup:', listError);
    }

    return backup;
  }

  private static async clearCorruptedGitState(): Promise<void> {
    const fs = await getFS();
    
    // Remove .git directory completely
    try {
      await this.removeDirectory(fs, '/repo/.git');
      console.log('Removed corrupted .git directory');
    } catch (error) {
      console.warn('Could not remove .git directory:', error);
    }
  }

  private static async removeDirectory(fs: any, dirPath: string): Promise<void> {
    try {
      const entries = await fs.promises.readdir(dirPath);
      
      for (const entry of entries) {
        const fullPath = `${dirPath}/${entry}`;
        const stat = await fs.promises.stat(fullPath);
        
        if (stat.isDirectory()) {
          await this.removeDirectory(fs, fullPath);
        } else {
          await fs.promises.unlink(fullPath);
        }
      }
      
      await fs.promises.rmdir(dirPath);
    } catch (error) {
      // Directory might not exist or already be removed
    }
  }
}
```

#### 3. File System Issues
```typescript
// Issue: File operations failing or file tree not updating
// Root Cause: BrowserFS synchronization issues or corruption

export class FileSystemTroubleshooter {
  static async diagnoseFileSystemIssues(): Promise<DiagnosisResult> {
    const issues: Issue[] = [];
    const fixes: Fix[] = [];

    // Check 1: BrowserFS initialization
    try {
      const fs = await getFS();
      if (!fs) {
        issues.push({
          type: 'initialization',
          severity: 'critical',
          message: 'BrowserFS not initialized'
        });
        fixes.push({
          action: 'reinitialize_browserfs',
          description: 'Reinitialize BrowserFS with fresh configuration'
        });
      }
    } catch (error) {
      issues.push({
        type: 'initialization',
        severity: 'critical',
        message: `BrowserFS initialization failed: ${error.message}`
      });
    }

    // Check 2: File tree consistency
    try {
      const fileTree = fileSystemManager.getFileTree();
      const actualFiles = await listFiles('/repo');
      
      if (!fileTree || this.countTreeFiles(fileTree) !== actualFiles.length) {
        issues.push({
          type: 'consistency',
          severity: 'medium',
          message: 'File tree out of sync with actual files'
        });
        fixes.push({
          action: 'rebuild_file_tree',
          description: 'Rebuild file tree from actual file system'
        });
      }
    } catch (error) {
      issues.push({
        type: 'consistency',
        severity: 'high',
        message: `File tree validation failed: ${error.message}`
      });
    }

    // Check 3: Dependency graph integrity
    try {
      const validationResult = await fileSystemManager.validateProject();
      if (!validationResult.valid) {
        issues.push({
          type: 'dependencies',
          severity: 'medium',
          message: `Dependency issues: ${validationResult.errors.join(', ')}`
        });
        fixes.push({
          action: 'rebuild_dependency_graph',
          description: 'Rebuild dependency graph from current files'
        });
      }
    } catch (error) {
      issues.push({
        type: 'dependencies',
        severity: 'low',
        message: `Dependency validation failed: ${error.message}`
      });
    }

    return { issues, fixes, canAutoFix: fixes.length > 0 };
  }

  static async autoFix(fixes: Fix[]): Promise<void> {
    for (const fix of fixes) {
      try {
        switch (fix.action) {
          case 'reinitialize_browserfs':
            await this.reinitializeBrowserFS();
            break;
          case 'rebuild_file_tree':
            await fileSystemManager.buildFileTree();
            break;
          case 'rebuild_dependency_graph':
            await fileSystemManager.buildDependencyGraph();
            break;
        }
        console.log(`Applied fix: ${fix.description}`);
      } catch (error) {
        console.error(`Fix failed: ${fix.description}`, error);
      }
    }
  }
}
```

#### 4. AI Integration Issues
```typescript
// Issue: AI responses not generating code or failing to parse
// Root Cause: API issues, prompt problems, or response parsing failures

export class AITroubleshooter {
  static async diagnoseAIIssues(agentId: string, lastResponse?: any): Promise<AIDiagnosis> {
    const diagnosis: AIDiagnosis = {
      apiConnectivity: 'unknown',
      promptQuality: 'unknown',
      responseFormat: 'unknown',
      recommendations: []
    };

    // Test 1: API Connectivity
    try {
      const testResponse = await this.testAPIConnectivity();
      diagnosis.apiConnectivity = testResponse.success ? 'good' : 'poor';
      
      if (!testResponse.success) {
        diagnosis.recommendations.push({
          type: 'api',
          message: 'Check API key validity and network connection',
          action: 'validate_api_credentials'
        });
      }
    } catch (error) {
      diagnosis.apiConnectivity = 'failed';
      diagnosis.recommendations.push({
        type: 'api',
        message: `API connectivity failed: ${error.message}`,
        action: 'check_network_and_credentials'
      });
    }

    // Test 2: Response Format Analysis
    if (lastResponse) {
      const formatAnalysis = this.analyzeResponseFormat(lastResponse);
      diagnosis.responseFormat = formatAnalysis.isValid ? 'good' : 'poor';
      
      if (!formatAnalysis.isValid) {
        diagnosis.recommendations.push({
          type: 'response',
          message: 'AI response format is invalid or incomplete',
          action: 'improve_prompt_specificity'
        });
      }
    }

    // Test 3: Prompt Quality Assessment
    const promptQuality = await this.assessPromptQuality(agentId);
    diagnosis.promptQuality = promptQuality.score > 0.7 ? 'good' : 'poor';
    
    if (promptQuality.score <= 0.7) {
      diagnosis.recommendations.push({
        type: 'prompt',
        message: 'Prompt quality is low, may result in poor AI responses',
        action: 'enhance_prompt_context'
      });
    }

    return diagnosis;
  }

  private static async testAPIConnectivity(): Promise<{ success: boolean; latency: number }> {
    const startTime = performance.now();
    
    try {
      const response = await fetch('/api/test/anthropic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: localStorage.getItem('llmApiKey')
        })
      });

      const latency = performance.now() - startTime;
      
      return {
        success: response.ok,
        latency
      };
    } catch (error) {
      return {
        success: false,
        latency: performance.now() - startTime
      };
    }
  }
}
```

---

## Code Examples & Patterns

### Custom Hook Patterns
```typescript
// Pattern 1: Resource Management Hook
export const useResource = <T>(
  fetchFn: () => Promise<T>,
  dependencies: any[] = []
): ResourceState<T> => {
  const [state, setState] = useState<ResourceState<T>>({
    data: null,
    loading: false,
    error: null,
    lastFetch: null
  });

  const fetch = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const data = await fetchFn();
      setState({
        data,
        loading: false,
        error: null,
        lastFetch: new Date()
      });
    } catch (error) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error instanceof Error ? error.message : String(error)
      }));
    }
  }, dependencies);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { ...state, refetch: fetch };
};

// Pattern 2: Async Operation Hook
export const useAsyncOperation = <T, P extends any[]>(
  operation: (...args: P) => Promise<T>
): AsyncOperationState<T, P> => {
  const [state, setState] = useState<AsyncOperationState<T, P>>({
    data: null,
    loading: false,
    error: null,
    lastOperation: null
  });

  const execute = useCallback(async (...args: P) => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    try {
      const result = await operation(...args);
      setState({
        data: result,
        loading: false,
        error: null,
        lastOperation: new Date()
      });
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));
      throw error;
    }
  }, [operation]);

  return { ...state, execute };
};
```

### Component Composition Patterns
```typescript
// Pattern 1: Compound Component Pattern
export const FileExplorer = {
  Root: ({ children, ...props }: FileExplorerProps) => (
    <div className="file-explorer" {...props}>
      {children}
    </div>
  ),
  
  Header: ({ title, actions }: HeaderProps) => (
    <div className="file-explorer-header">
      <h3>{title}</h3>
      <div className="actions">{actions}</div>
    </div>
  ),
  
  Tree: ({ nodes, onSelect }: TreeProps) => (
    <div className="file-tree">
      {nodes.map(node => (
        <FileExplorer.Node key={node.id} node={node} onSelect={onSelect} />
      ))}
    </div>
  ),
  
  Node: ({ node, onSelect }: NodeProps) => (
    <div 
      className={`file-node ${node.type}`}
      onClick={() => onSelect(node)}
    >
      <FileIcon type={node.type} />
      <span>{node.name}</span>
    </div>
  )
};

// Usage:
<FileExplorer.Root>
  <FileExplorer.Header 
    title="Project Files" 
    actions={<AddFileButton />} 
  />
  <FileExplorer.Tree 
    nodes={fileTree} 
    onSelect={handleFileSelect} 
  />
</FileExplorer.Root>
```

### Error Boundary Implementation
```typescript
// Comprehensive error boundary with recovery
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: 0
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
      errorId: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({
      errorInfo
    });

    // Log error with context
    console.error('Error Boundary caught error:', {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      errorId: this.state.errorId
    });

    // Report error to monitoring service
    this.reportError(error, errorInfo);
  }

  private reportError(error: Error, errorInfo: React.ErrorInfo): void {
    // In production, send to error monitoring service
    const errorReport = {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      userId: this.getUserId(),
      sessionId: this.getSessionId()
    };

    // Send to monitoring service (implement based on your service)
    // sendErrorReport(errorReport);
  }

  private handleRetry = (): void => {
    this.setState(prev => ({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: prev.retryCount + 1
    }));
  };

  private handleReset = (): void => {
    // Clear application state and restart
    localStorage.clear();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary">
          <div className="error-content">
            <h2>Something went wrong</h2>
            <p>An unexpected error occurred in the application.</p>
            
            {this.props.showDetails && (
              <details className="error-details">
                <summary>Error Details</summary>
                <pre>{this.state.error?.message}</pre>
                <pre>{this.state.error?.stack}</pre>
              </details>
            )}

            <div className="error-actions">
              <button onClick={this.handleRetry}>
                Try Again
              </button>
              <button onClick={this.handleReset}>
                Reset Application
              </button>
            </div>

            <p className="error-id">
              Error ID: {this.state.errorId}
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
```

---

## Performance Monitoring & Analytics

### Performance Metrics Collection
```typescript
// Comprehensive performance monitoring
export class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: PerformanceMetrics = {};
  private observers: PerformanceObserver[] = [];

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  initialize(): void {
    this.setupPerformanceObservers();
    this.startMemoryMonitoring();
    this.setupUserTimingMeasures();
  }

  private setupPerformanceObservers(): void {
    // Navigation timing
    const navObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'navigation') {
          this.metrics.navigation = {
            domContentLoaded: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart,
            loadComplete: entry.loadEventEnd - entry.loadEventStart,
            firstPaint: this.getFirstPaint(),
            firstContentfulPaint: this.getFirstContentfulPaint()
          };
        }
      }
    });
    navObserver.observe({ entryTypes: ['navigation'] });
    this.observers.push(navObserver);

    // Resource timing
    const resourceObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'resource') {
          this.trackResourceLoad(entry as PerformanceResourceTiming);
        }
      }
    });
    resourceObserver.observe({ entryTypes: ['resource'] });
    this.observers.push(resourceObserver);

    // User timing
    const userTimingObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'measure') {
          this.trackUserTiming(entry as PerformanceMeasure);
        }
      }
    });
    userTimingObserver.observe({ entryTypes: ['measure'] });
    this.observers.push(userTimingObserver);
  }

  // Custom timing measurements
  startTiming(name: string): void {
    performance.mark(`${name}-start`);
  }

  endTiming(name: string): number {
    performance.mark(`${name}-end`);
    performance.measure(name, `${name}-start`, `${name}-end`);
    
    const measure = performance.getEntriesByName(name, 'measure')[0];
    return measure ? measure.duration : 0;
  }

  // Memory monitoring
  private startMemoryMonitoring(): void {
    if ('memory' in performance) {
      setInterval(() => {
        const memInfo = (performance as any).memory;
        this.metrics.memory = {
          used: memInfo.usedJSHeapSize,
          total: memInfo.totalJSHeapSize,
          limit: memInfo.jsHeapSizeLimit,
          timestamp: Date.now()
        };

        // Alert on high memory usage
        if (memInfo.usedJSHeapSize > memInfo.jsHeapSizeLimit * 0.9) {
          console.warn('High memory usage detected:', memInfo);
          this.triggerMemoryCleanup();
        }
      }, 10000); // Check every 10 seconds
    }
  }

  // Generate performance report
  generateReport(): PerformanceReport {
    return {
      timestamp: new Date(),
      navigation: this.metrics.navigation,
      resources: this.metrics.resources,
      userTimings: this.metrics.userTimings,
      memory: this.metrics.memory,
      recommendations: this.generateRecommendations()
    };
  }

  private generateRecommendations(): PerformanceRecommendation[] {
    const recommendations: PerformanceRecommendation[] = [];

    // Memory recommendations
    if (this.metrics.memory?.used > 100 * 1024 * 1024) { // 100MB
      recommendations.push({
        type: 'memory',
        severity: 'medium',
        message: 'High memory usage detected',
        suggestion: 'Consider clearing file content cache or reducing open files'
      });
    }

    // Load time recommendations
    if (this.metrics.navigation?.loadComplete > 3000) { // 3 seconds
      recommendations.push({
        type: 'loading',
        severity: 'high',
        message: 'Slow application load time',
        suggestion: 'Consider code splitting or reducing initial bundle size'
      });
    }

    // Resource recommendations
    const slowResources = this.metrics.resources?.filter(r => r.duration > 1000) || [];
    if (slowResources.length > 0) {
      recommendations.push({
        type: 'resources',
        severity: 'medium',
        message: `${slowResources.length} slow-loading resources detected`,
        suggestion: 'Optimize resource loading or use CDN caching'
      });
    }

    return recommendations;
  }
}
```

---

## Deployment & Production Configuration

### Build Configuration
```typescript
// Production-ready Vite configuration
export default defineConfig({
  plugins: [
    react(),
    // Bundle analyzer for optimization
    bundleAnalyzer({
      analyzerMode: 'static',
      openAnalyzer: false,
      generateStatsFile: true
    })
  ],
  
  // Build optimization
  build: {
    target: 'es2020',
    minify: 'terser',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          // Vendor chunks
          'react-vendor': ['react', 'react-dom'],
          'monaco-editor': ['@monaco-editor/react'],
          'git-vendor': ['isomorphic-git'],
          'ui-vendor': ['lucide-react', 'react-toastify'],
          
          // Feature chunks
          'ai-integration': ['./src/utils/anthropic.ts'],
          'git-operations': ['./src/utils/gitClient.ts'],
          'file-system': ['./src/utils/fileSystem.ts']
        }
      }
    },
    
    // Chunk size warnings
    chunkSizeWarningLimit: 1000,
    
    // Asset optimization
    assetsDir: 'assets',
    assetsInlineLimit: 4096
  },
  
  // Development optimization
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
        secure: false
      }
    }
  },
  
  // Browser compatibility
  resolve: {
    alias: {
      buffer: 'buffer',
      process: 'process/browser',
      util: 'util',
      stream: 'stream-browserify',
      crypto: 'crypto-browserify'
    }
  },
  
  define: {
    global: 'globalThis',
    'process.env': {}
  },
  
  optimizeDeps: {
    include: [
      'buffer',
      'process',
      'util',
      'stream-browserify',
      'crypto-browserify'
    ],
    exclude: [
      'child_process',
      'fs',
      'path'
    ]
  }
});
```

### Environment Configuration
```typescript
// Environment-specific configuration
interface EnvironmentConfig {
  development: {
    apiBaseUrl: 'http://localhost:5001';
    enableDebugLogs: true;
    enablePerformanceMonitoring: true;
    enableHotReload: true;
    mockExternalAPIs: false;
    enableSourceMaps: true;
  };
  
  staging: {
    apiBaseUrl: 'https://staging-api.multiagent.dev';
    enableDebugLogs: true;
    enablePerformanceMonitoring: true;
    enableHotReload: false;
    mockExternalAPIs: false;
    enableSourceMaps: true;
  };
  
  production: {
    apiBaseUrl: 'https://api.multiagent.dev';
    enableDebugLogs: false;
    enablePerformanceMonitoring: true;
    enableHotReload: false;
    mockExternalAPIs: false;
    enableSourceMaps: false;
  };
}

// Configuration loader
export const getConfig = (): EnvironmentConfig[keyof EnvironmentConfig] => {
  const env = import.meta.env.MODE as keyof EnvironmentConfig;
  return environmentConfig[env] || environmentConfig.development;
};

// Feature flags system
export class FeatureFlags {
  private static flags: Map<string, boolean> = new Map([
    ['enable-ai-suggestions', true],
    ['enable-git-integration', true],
    ['enable-test-generation', true],
    ['enable-performance-monitoring', true],
    ['enable-error-reporting', true],
    ['enable-analytics', false],
    ['enable-collaboration-features', true],
    ['enable-advanced-debugging', false]
  ]);

  static isEnabled(flag: string): boolean {
    return this.flags.get(flag) ?? false;
  }

  static enable(flag: string): void {
    this.flags.set(flag, true);
  }

  static disable(flag: string): void {
    this.flags.set(flag, false);
  }

  static getAllFlags(): { [key: string]: boolean } {
    return Object.fromEntries(this.flags);
  }
}
```

### Monitoring & Analytics
```typescript
// Application monitoring system
export class ApplicationMonitor {
  private static instance: ApplicationMonitor;
  private metrics: ApplicationMetrics = {};
  private errorCount: number = 0;
  private sessionStart: number = Date.now();

  static getInstance(): ApplicationMonitor {
    if (!ApplicationMonitor.instance) {
      ApplicationMonitor.instance = new ApplicationMonitor();
    }
    return ApplicationMonitor.instance;
  }

  initialize(): void {
    this.setupErrorTracking();
    this.setupPerformanceTracking();
    this.setupUserInteractionTracking();
    this.startSessionTracking();
  }

  // Error tracking with categorization
  private setupErrorTracking(): void {
    window.addEventListener('error', (event) => {
      this.trackError({
        type: 'javascript',
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack,
        timestamp: Date.now()
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      this.trackError({
        type: 'promise',
        message: event.reason?.message || String(event.reason),
        stack: event.reason?.stack,
        timestamp: Date.now()
      });
    });
  }

  // User interaction tracking
  private setupUserInteractionTracking(): void {
    const interactions = ['click', 'keydown', 'scroll'];
    
    interactions.forEach(eventType => {
      document.addEventListener(eventType, (event) => {
        this.trackInteraction({
          type: eventType,
          target: this.getElementSelector(event.target as Element),
          timestamp: Date.now()
        });
      }, { passive: true });
    });
  }

  // Performance tracking
  private setupPerformanceTracking(): void {
    // Track component render times
    this.trackComponentPerformance();
    
    // Track API call performance
    this.trackAPIPerformance();
    
    // Track file operation performance
    this.trackFileOperationPerformance();
  }

  // Generate comprehensive analytics report
  generateAnalyticsReport(): AnalyticsReport {
    const sessionDuration = Date.now() - this.sessionStart;
    
    return {
      session: {
        duration: sessionDuration,
        startTime: new Date(this.sessionStart),
        endTime: new Date(),
        userAgent: navigator.userAgent,
        platform: navigator.platform
      },
      
      errors: {
        total: this.errorCount,
        byType: this.groupErrorsByType(),
        criticalErrors: this.getCriticalErrors()
      },
      
      performance: {
        averageResponseTime: this.calculateAverageResponseTime(),
        slowestOperations: this.getSlowestOperations(),
        memoryUsage: this.getCurrentMemoryUsage()
      },
      
      usage: {
        filesCreated: this.metrics.filesCreated || 0,
        tasksCompleted: this.metrics.tasksCompleted || 0,
        aiInteractions: this.metrics.aiInteractions || 0,
        gitOperations: this.metrics.gitOperations || 0
      },
      
      recommendations: this.generateUsageRecommendations()
    };
  }
}
```

---

## Testing Strategy & Implementation

### Unit Testing Patterns
```typescript
// Comprehensive testing utilities
export const testUtils = {
  // Mock factory for AI responses
  createMockAIResponse: (content: string, agentRole: string = 'frontend'): AIResponse => ({
    content,
    model: agentRole,
    success: true,
    responses: [{
      model: agentRole,
      content
    }],
    usage: {
      input_tokens: 100,
      output_tokens: 200
    }
  }),

  // Mock file system operations
  createMockFileSystem: (): MockFileSystem => ({
    files: new Map(),
    directories: new Set(),
    
    async writeFile(path: string, content: string): Promise<void> {
      this.files.set(path, content);
    },
    
    async readFile(path: string): Promise<string> {
      const content = this.files.get(path);
      if (content === undefined) {
        throw new Error(`File not found: ${path}`);
      }
      return content;
    },
    
    async listFiles(dir: string): Promise<string[]> {
      return Array.from(this.files.keys()).filter(path => path.startsWith(dir));
    }
  }),

  // Component testing helpers
  renderWithProviders: (component: React.ReactElement, options?: RenderOptions) => {
    const AllProviders = ({ children }: { children: React.ReactNode }) => (
      <ErrorBoundary>
        <ToastContainer />
        {children}
      </ErrorBoundary>
    );

    return render(component, {
      wrapper: AllProviders,
      ...options
    });
  },

  // Async testing utilities
  waitForAsyncOperation: async (operation: () => Promise<any>, timeout: number = 5000): Promise<any> => {
    return Promise.race([
      operation(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Operation timed out')), timeout)
      )
    ]);
  }
};

// Example comprehensive test suite
describe('useCollaboration Hook', () => {
  let mockFileSystem: MockFileSystem;
  let mockAIClient: MockAIClient;

  beforeEach(() => {
    mockFileSystem = testUtils.createMockFileSystem();
    mockAIClient = testUtils.createMockAIClient();
    
    // Reset localStorage
    localStorage.clear();
    localStorage.setItem('llmApiKey', 'test-key');
    localStorage.setItem('llmProvider', 'anthropic');
  });

  afterEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  describe('Task Management', () => {
    it('should create tasks without duplicates', async () => {
      const { result } = renderHook(() => useCollaboration());

      // Create first task
      await act(async () => {
        await result.current.createTask({
          title: 'Test Task',
          description: 'Test Description',
          assignedTo: 'frontend-dev',
          priority: 'medium',
          status: 'pending'
        });
      });

      expect(result.current.tasks).toHaveLength(1);

      // Attempt to create duplicate
      await act(async () => {
        await result.current.createTask({
          title: 'Test Task',
          description: 'Test Description',
          assignedTo: 'frontend-dev',
          priority: 'medium',
          status: 'pending'
        });
      });

      // Should still have only one task
      expect(result.current.tasks).toHaveLength(1);
    });

    it('should handle task execution with proper state transitions', async () => {
      const { result } = renderHook(() => useCollaboration());

      // Add a file first
      act(() => {
        result.current.addFile({
          name: 'test.js',
          language: 'javascript',
          content: 'console.log("test");',
          path: '/repo/test.js'
        });
        result.current.setActiveFileId('/repo/test.js');
      });

      // Create and execute task
      await act(async () => {
        await result.current.createTask({
          title: 'Enhance Code',
          description: 'Improve the code quality',
          assignedTo: 'frontend-dev',
          priority: 'high',
          status: 'pending'
        });
      });

      const taskId = result.current.tasks[0].id;

      // Execute task
      await act(async () => {
        await result.current.simulateAIContribution(
          'frontend-dev',
          'Enhance Code: Improve the code quality',
          taskId
        );
      });

      // Verify state transitions
      expect(result.current.tasks[0].status).toBe('completed');
      expect(result.current.edits).toHaveLength(1);
      expect(result.current.edits[0].agentId).toBe('frontend-dev');
    });
  });

  describe('File Operations', () => {
    it('should handle file creation with proper validation', async () => {
      const { result } = renderHook(() => useCollaboration());

      await act(async () => {
        await result.current.addFile({
          name: 'newFile.js',
          language: 'javascript',
          content: 'const test = "hello";',
          path: '/repo/newFile.js'
        });
      });

      expect(result.current.files).toHaveLength(1);
      expect(result.current.files[0].name).toBe('newFile.js');
      expect(result.current.files[0].content).toBe('const test = "hello";');
    });

    it('should update file content and sync with file system', async () => {
      const { result } = renderHook(() => useCollaboration());

      // Add file
      act(() => {
        result.current.addFile({
          name: 'test.js',
          language: 'javascript',
          content: 'original content',
          path: '/repo/test.js'
        });
      });

      const fileId = result.current.files[0].id;

      // Update content
      await act(async () => {
        await result.current.updateFileContent(fileId, 'updated content');
      });

      expect(result.current.files[0].content).toBe('updated content');
      
      // Verify file system sync
      expect(mockFileSystem.files.get('/repo/test.js')).toBe('updated content');
    });
  });

  describe('Edit Management', () => {
    it('should handle edit approval workflow', async () => {
      const { result } = renderHook(() => useCollaboration());

      // Setup file
      act(() => {
        result.current.addFile({
          name: 'test.js',
          language: 'javascript',
          content: 'original code',
          path: '/repo/test.js'
        });
      });

      const fileId = result.current.files[0].id;

      // Propose edit
      act(() => {
        result.current.proposeEdit({
          agentId: 'frontend-dev',
          fileId,
          changes: {
            range: {
              startLineNumber: 1,
              startColumn: 1,
              endLineNumber: 1,
              endColumn: 1
            },
            text: 'enhanced code'
          },
          reason: 'Code improvement'
        });
      });

      expect(result.current.edits).toHaveLength(1);
      expect(result.current.edits[0].status).toBe('pending');

      // Approve edit
      act(() => {
        result.current.approveEdit(result.current.edits[0].id);
      });

      expect(result.current.edits[0].status).toBe('approved');
      expect(result.current.files[0].content).toBe('enhanced code');
    });
  });
});
```

### Integration Testing
```typescript
// End-to-end workflow testing
describe('Complete Collaboration Workflow', () => {
  let testEnvironment: TestEnvironment;

  beforeEach(async () => {
    testEnvironment = await setupTestEnvironment();
  });

  afterEach(async () => {
    await testEnvironment.cleanup();
  });

  it('should complete full collaboration cycle', async () => {
    const { app, mockAPI } = testEnvironment;

    // 1. User sends message
    const messageInput = screen.getByPlaceholderText(/type a message/i);
    const sendButton = screen.getByRole('button', { name: /send/i });

    fireEvent.change(messageInput, { target: { value: 'Create a login form' } });
    fireEvent.click(sendButton);

    // 2. Wait for task creation
    await waitFor(() => {
      expect(screen.getByText(/task created/i)).toBeInTheDocument();
    });

    // 3. Execute task
    const executeButton = screen.getByRole('button', { name: /start task/i });
    fireEvent.click(executeButton);

    // 4. Wait for AI response
    await waitFor(() => {
      expect(screen.getByText(/code suggestion/i)).toBeInTheDocument();
    }, { timeout: 10000 });

    // 5. Approve edit
    const approveButton = screen.getByRole('button', { name: /approve/i });
    fireEvent.click(approveButton);

    // 6. Verify file was created and updated
    await waitFor(() => {
      expect(screen.getByText(/loginForm\.jsx/i)).toBeInTheDocument();
    });

    // 7. Verify code was applied
    const editor = screen.getByRole('textbox');
    expect(editor).toHaveValue(expect.stringContaining('LoginForm'));
  });

  it('should handle error scenarios gracefully', async () => {
    const { mockAPI } = testEnvironment;

    // Mock API failure
    mockAPI.mockImplementation(() => {
      throw new Error('API temporarily unavailable');
    });

    // Trigger operation that will fail
    const executeButton = screen.getByRole('button', { name: /start task/i });
    fireEvent.click(executeButton);

    // Verify error handling
    await waitFor(() => {
      expect(screen.getByText(/error generating code/i)).toBeInTheDocument();
    });

    // Verify task status updated
    expect(screen.getByText(/blocked/i)).toBeInTheDocument();
  });
});
```

---

## Future Enhancements & Roadmap

### Planned Features (Next 6 Months)

#### 1. Real-time Collaboration
```typescript
// WebSocket-based real-time collaboration
interface CollaborationSession {
  id: string;
  participants: Participant[];
  sharedState: SharedState;
  operationalTransform: OTEngine;
}

// Operational Transform for concurrent editing
class OperationalTransform {
  // Transform operations for concurrent editing
  transform(op1: Operation, op2: Operation): [Operation, Operation] {
    // Implementation of operational transform algorithm
    // Handles concurrent edits to the same document
  }

  // Apply operation to document
  apply(document: string, operation: Operation): string {
    // Apply text operation to document
  }

  // Compose multiple operations
  compose(ops: Operation[]): Operation {
    // Combine multiple operations into one
  }
}
```

#### 2. Advanced AI Models Integration
```typescript
// Multi-model AI system
interface AIModelProvider {
  name: string;
  models: AIModel[];
  capabilities: string[];
  pricing: PricingInfo;
}

class MultiModelAISystem {
  private providers: Map<string, AIModelProvider> = new Map();

  // Route requests to best model for task
  async routeRequest(request: AIRequest): Promise<AIResponse> {
    const bestModel = this.selectBestModel(request);
    return await this.callModel(bestModel, request);
  }

  private selectBestModel(request: AIRequest): AIModel {
    // Model selection based on:
    // - Task complexity
    // - Required capabilities
    // - Cost considerations
    // - Response time requirements
  }
}
```

#### 3. Plugin System Architecture
```typescript
// Extensible plugin system
interface Plugin {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  
  // Plugin lifecycle
  initialize(context: PluginContext): Promise<void>;
  activate(): Promise<void>;
  deactivate(): Promise<void>;
  dispose(): Promise<void>;
  
  // Plugin capabilities
  contributes: {
    commands?: Command[];
    agents?: AgentDefinition[];
    fileTypes?: FileTypeDefinition[];
    themes?: ThemeDefinition[];
  };
}

// Plugin manager
class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  private activePlugins: Set<string> = new Set();

  async installPlugin(pluginPackage: PluginPackage): Promise<void> {
    // Validate plugin
    await this.validatePlugin(pluginPackage);
    
    // Install dependencies
    await this.installPluginDependencies(pluginPackage);
    
    // Register plugin
    this.plugins.set(pluginPackage.id, pluginPackage);
    
    // Initialize if auto-activate
    if (pluginPackage.autoActivate) {
      await this.activatePlugin(pluginPackage.id);
    }
  }

  async activatePlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) throw new Error('Plugin not found');

    await plugin.initialize(this.createPluginContext(plugin));
    await plugin.activate();
    
    this.activePlugins.add(pluginId);
  }
}
```

### Technical Improvements (Next 12 Months)

#### 1. WebAssembly Integration
```typescript
// WASM modules for performance-critical operations
interface WASMModule {
  // Git operations in WASM for better performance
  gitOperations: {
    diff(oldContent: string, newContent: string): Promise<DiffResult>;
    merge(base: string, ours: string, theirs: string): Promise<MergeResult>;
    blame(content: string, history: CommitHistory[]): Promise<BlameResult>;
  };
  
  // Code analysis in WASM
  codeAnalysis: {
    parseAST(code: string, language: string): Promise<AST>;
    calculateComplexity(ast: AST): Promise<ComplexityMetrics>;
    findDependencies(ast: AST): Promise<DependencyInfo[]>;
  };
  
  // Cryptographic operations
  crypto: {
    hash(data: Uint8Array): Promise<Uint8Array>;
    encrypt(data: Uint8Array, key: Uint8Array): Promise<Uint8Array>;
    decrypt(data: Uint8Array, key: Uint8Array): Promise<Uint8Array>;
  };
}

// WASM module loader
class WASMLoader {
  private modules: Map<string, WebAssembly.Module> = new Map();

  async loadModule(name: string, url: string): Promise<WASMModule> {
    if (this.modules.has(name)) {
      return this.instantiateModule(this.modules.get(name)!);
    }

    const response = await fetch(url);
    const bytes = await response.arrayBuffer();
    const module = await WebAssembly.compile(bytes);
    
    this.modules.set(name, module);
    return this.instantiateModule(module);
  }

  private async instantiateModule(module: WebAssembly.Module): Promise<WASMModule> {
    const instance = await WebAssembly.instantiate(module, {
      // Import object with required functions
    });

    return this.createModuleInterface(instance);
  }
}
```

#### 2. Advanced Caching & Offline Support
```typescript
// Service Worker for offline functionality
class OfflineManager {
  private serviceWorker: ServiceWorkerRegistration | null = null;
  private cacheStrategy: CacheStrategy;

  async initialize(): Promise<void> {
    if ('serviceWorker' in navigator) {
      this.serviceWorker = await navigator.serviceWorker.register('/sw.js');
      
      this.serviceWorker.addEventListener('message', this.handleSWMessage);
      
      // Setup cache strategy
      this.cacheStrategy = new CacheStrategy({
        staticAssets: 'cache-first',
        apiResponses: 'network-first',
        fileContent: 'cache-first',
        aiResponses: 'network-first'
      });
    }
  }

  // Offline-first file operations
  async saveFileOffline(path: string, content: string): Promise<void> {
    // Save to IndexedDB immediately
    await this.saveToIndexedDB(path, content);
    
    // Queue for sync when online
    await this.queueForSync({
      type: 'file-update',
      path,
      content,
      timestamp: Date.now()
    });
  }

  // Sync when back online
  async syncWhenOnline(): Promise<void> {
    const queuedOperations = await this.getQueuedOperations();
    
    for (const operation of queuedOperations) {
      try {
        await this.syncOperation(operation);
        await this.removeFromQueue(operation.id);
      } catch (error) {
        console.error('Sync failed for operation:', operation, error);
      }
    }
  }
}
```

### Scalability Considerations

#### 1. Microservices Architecture
```typescript
// Service decomposition for scalability
interface ServiceArchitecture {
  // AI Service
  aiService: {
    endpoint: 'https://ai-service.multiagent.dev';
    responsibilities: [
      'AI model management',
      'Prompt optimization',
      'Response caching',
      'Model routing'
    ];
    scaling: 'horizontal';
    loadBalancing: 'round-robin';
  };

  // Git Service
  gitService: {
    endpoint: 'https://git-service.multiagent.dev';
    responsibilities: [
      'Git operations',
      'Repository management',
      'Branch operations',
      'Conflict resolution'
    ];
    scaling: 'horizontal';
    loadBalancing: 'least-connections';
  };

  // File Service
  fileService: {
    endpoint: 'https://file-service.multiagent.dev';
    responsibilities: [
      'File operations',
      'Content management',
      'Search and indexing',
      'Backup and recovery'
    ];
    scaling: 'horizontal';
    loadBalancing: 'consistent-hashing';
  };

  // Test Service
  testService: {
    endpoint: 'https://test-service.multiagent.dev';
    responsibilities: [
      'Test execution',
      'Coverage analysis',
      'Performance testing',
      'Result aggregation'
    ];
    scaling: 'horizontal';
    loadBalancing: 'resource-based';
  };
}
```

#### 2. Database Integration
```typescript
// PostgreSQL integration for persistence
interface DatabaseSchema {
  // Projects table
  projects: {
    id: string;
    name: string;
    owner_id: string;
    github_repo: string;
    created_at: Date;
    updated_at: Date;
    settings: ProjectSettings;
  };

  // Files table
  files: {
    id: string;
    project_id: string;
    path: string;
    content: string;
    language: string;
    created_at: Date;
    updated_at: Date;
    created_by: string;
  };

  // Tasks table
  tasks: {
    id: string;
    project_id: string;
    title: string;
    description: string;
    assigned_to: string;
    status: TaskStatus;
    priority: TaskPriority;
    created_at: Date;
    completed_at?: Date;
    metadata: any;
  };

  // Edits table
  edits: {
    id: string;
    project_id: string;
    file_id: string;
    agent_id: string;
    changes: any;
    status: EditStatus;
    reason: string;
    created_at: Date;
    reviewed_at?: Date;
    reviewed_by?: string;
  };
}

// Database operations with connection pooling
class DatabaseManager {
  private pool: Pool;

  constructor(config: DatabaseConfig) {
    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      max: 20,                    // Maximum connections
      idleTimeoutMillis: 30000,   // Close idle connections after 30s
      connectionTimeoutMillis: 2000, // Timeout connection attempts after 2s
    });
  }

  // Project operations
  async createProject(project: CreateProjectRequest): Promise<Project> {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const projectResult = await client.query(
        'INSERT INTO projects (name, owner_id, github_repo, settings) VALUES ($1, $2, $3, $4) RETURNING *',
        [project.name, project.ownerId, project.githubRepo, JSON.stringify(project.settings)]
      );
      
      const projectId = projectResult.rows[0].id;
      
      // Create initial files
      for (const file of project.initialFiles) {
        await client.query(
          'INSERT INTO files (project_id, path, content, language, created_by) VALUES ($1, $2, $3, $4, $5)',
          [projectId, file.path, file.content, file.language, project.ownerId]
        );
      }
      
      await client.query('COMMIT');
      
      return projectResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
```

---

## API Reference & Documentation

### Core Hooks API
```typescript
// useCollaboration - Main business logic hook
interface UseCollaborationAPI {
  // State
  agents: AIAgent[];
  files: CodeFile[];
  activeFileId: string | null;
  activeFile: CodeFile | undefined;
  edits: CodeEdit[];
  messages: ChatMessage[];
  tasks: Task[];
  snapshots: ProjectSnapshot[];
  isCollaborating: boolean;

  // File Operations
  addFile(file: Omit<CodeFile, 'id'>): Promise<void>;
  updateFileContent(fileId: string, content: string): Promise<void>;
  setActiveFileId(fileId: string): void;

  // Task Management
  createTask(task: Omit<Task, 'id' | 'createdAt'>, autoStart?: boolean): Promise<void>;
  simulateAIContribution(
    agentId: string, 
    taskDescription: string, 
    taskId?: string,
    explicitContext?: { sourceFilePath?: string; sourceContent?: string }
  ): Promise<void>;

  // Edit Management
  proposeEdit(edit: Omit<CodeEdit, 'id' | 'timestamp'>): void;
  approveEdit(editId: string): Promise<void>;
  rejectEdit(editId: string): void;
  commentOnEdit(editId: string, comment: string): void;
  pushEditToBranch(editId: string): Promise<void>;

  // Communication
  addMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): void;

  // Version Control
  createSnapshot(name: string, description: string): void;
}

// Usage example
const MyComponent: React.FC = () => {
  const {
    agents,
    files,
    activeFileId,
    createTask,
    simulateAIContribution,
    approveEdit
  } = useCollaboration();

  const handleCreateLoginForm = async () => {
    await createTask({
      title: 'Create Login Form',
      description: 'Implement a responsive login form with validation',
      assignedTo: 'frontend-dev',
      priority: 'high',
      status: 'pending'
    }, true); // Auto-start
  };

  return (
    <div>
      {/* Component implementation */}
    </div>
  );
};
```

### Utility Functions API
```typescript
// File operations
import { 
  writeFile, 
  readFile, 
  listFiles,
  createDirectory,
  deleteFile,
  moveFile 
} from './utils/fsUtils';

// Git operations
import { 
  commitAll, 
  pushBranch, 
  createAgentBranch,
  checkoutBranch,
  listBranches,
  getCurrentBranch 
} from './utils/gitClient';

// AI integration
import { 
  callAnthropic, 
  extractTaskAssignment,
  generateRoleSpecificPrompt 
} from './utils/anthropic';

// File system management
import { fileSystemManager } from './utils/fileSystem';

// Example usage
const createNewFeature = async () => {
  // 1. Create feature directory
  await createDirectory('/repo/src/features/user-profile');
  
  // 2. Create component file
  await writeFile(
    '/repo/src/features/user-profile/UserProfile.tsx',
    generateComponentTemplate('UserProfile')
  );
  
  // 3. Update dependency graph
  await fileSystemManager.buildDependencyGraph();
  
  // 4. Create git branch
  const branchName = await createAgentBranch('frontend-dev', 'frontend');
  
  // 5. Commit changes
  await commitAll({
    message: 'Add user profile feature',
    author: { name: 'Frontend Dev', email: 'frontend@example.com' },
    agentId: 'frontend-dev'
  });
  
  // 6. Push to remote
  await pushBranch({
    branch: branchName,
    token: getGitHubToken(),
    url: getRepositoryUrl()
  });
};
```

### Configuration API
```typescript
// Application configuration
interface AppConfig {
  // LLM Configuration
  llm: {
    provider: 'anthropic' | 'openrouter' | 'openai';
    apiKey: string;
    model?: string;
    maxTokens?: number;
    temperature?: number;
  };

  // GitHub Configuration
  github: {
    token: string;
    owner: string;
    repo: string;
    defaultBranch: string;
  };

  // Editor Configuration
  editor: {
    theme: 'light' | 'dark' | 'auto';
    fontSize: number;
    fontFamily: string;
    tabSize: number;
    wordWrap: boolean;
    minimap: boolean;
  };

  // Collaboration Configuration
  collaboration: {
    autoApproveEdits: boolean;
    maxConcurrentTasks: number;
    taskTimeout: number;
    enableRealTimeSync: boolean;
  };
}

// Configuration management
export class ConfigManager {
  private static config: AppConfig;

  static load(): AppConfig {
    const stored = localStorage.getItem('app-config');
    if (stored) {
      try {
        this.config = { ...defaultConfig, ...JSON.parse(stored) };
      } catch (error) {
        console.warn('Failed to parse stored config, using defaults');
        this.config = defaultConfig;
      }
    } else {
      this.config = defaultConfig;
    }
    
    return this.config;
  }

  static save(config: Partial<AppConfig>): void {
    this.config = { ...this.config, ...config };
    localStorage.setItem('app-config', JSON.stringify(this.config));
  }

  static get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }

  static set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.config[key] = value;
    this.save(this.config);
  }
}
```

---

## Conclusion & Best Practices

### Development Best Practices

#### 1. Code Organization
```typescript
// Recommended project structure
src/
├── components/              # React components
│   ├── ui/                 # Reusable UI components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   └── Modal.tsx
│   ├── features/           # Feature-specific components
│   │   ├── editor/
│   │   ├── chat/
│   │   └── agents/
│   └── layout/             # Layout components
│       ├── Header.tsx
│       └── Sidebar.tsx
├── hooks/                  # Custom React hooks
│   ├── useCollaboration.ts
│   ├── useFileSystem.ts
│   └── useGitOperations.ts
├── utils/                  # Utility functions
│   ├── api/               # API clients
│   ├── file-system/       # File operations
│   ├── git/               # Git operations
│   └── validation/        # Input validation
├── types/                  # TypeScript definitions
│   ├── index.ts           # Main types
│   ├── api.ts             # API types
│   └── git.ts             # Git types
├── constants/              # Application constants
├── config/                 # Configuration files
└── __tests__/             # Test files
    ├── components/
    ├── hooks/
    └── utils/
```

#### 2. Error Handling Patterns
```typescript
// Consistent error handling across the application
const withErrorHandling = <T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  context: string
) => {
  return async (...args: T): Promise<R> => {
    try {
      return await fn(...args);
    } catch (error) {
      console.error(`[${context}] Error:`, error);
      
      // User-friendly error display
      toast.error(getUserFriendlyMessage(error, context));
      
      // Error reporting
      reportError(error, context, args);
      
      throw error;
    }
  };
};

// Usage
const safeCreateFile = withErrorHandling(
  fileSystemManager.createFile.bind(fileSystemManager),
  'File Creation'
);
```

#### 3. Performance Optimization Guidelines
```typescript
// Performance optimization checklist
const performanceOptimizations = {
  // React optimizations
  react: [
    'Use React.memo for expensive components',
    'Implement useMemo for expensive calculations',
    'Use useCallback for event handlers',
    'Avoid inline object/array creation in render',
    'Use React.lazy for code splitting',
    'Implement proper key props for lists'
  ],

  // File system optimizations
  fileSystem: [
    'Cache file content in memory',
    'Debounce file save operations',
    'Use virtual scrolling for large file lists',
    'Implement lazy loading for file tree',
    'Batch file operations when possible'
  ],

  // Git optimizations
  git: [
    'Use shallow clones when possible',
    'Batch commit operations',
    'Implement commit message templates',
    'Cache branch information',
    'Use server-side proxy for push operations'
  ],

  // AI optimizations
  ai: [
    'Cache AI responses for similar requests',
    'Implement request deduplication',
    'Use streaming responses for long operations',
    'Batch multiple requests when possible',
    'Implement prompt optimization'
  ]
};
```

### Security Best Practices
```typescript
// Security implementation checklist
const securityMeasures = {
  // Input validation
  validation: [
    'Validate all user inputs',
    'Sanitize file paths',
    'Validate file content',
    'Check file size limits',
    'Validate API responses'
  ],

  // Authentication
  authentication: [
    'Encrypt API keys in localStorage',
    'Validate token formats',
    'Implement token expiration',
    'Use secure token storage',
    'Implement logout functionality'
  ],

  // Code execution
  codeExecution: [
    'Sandbox code execution in iframes',
    'Validate code before execution',
    'Limit execution time',
    'Prevent dangerous operations',
    'Monitor resource usage'
  ],

  // Data protection
  dataProtection: [
    'Encrypt sensitive data',
    'Implement data retention policies',
    'Secure API communications',
    'Validate external resources',
    'Implement CORS properly'
  ]
};
```

### Testing Guidelines
```typescript
// Comprehensive testing strategy
const testingStrategy = {
  // Unit tests (70% of tests)
  unit: {
    coverage: '>90%',
    focus: [
      'Individual functions and methods',
      'Component behavior',
      'Hook functionality',
      'Utility functions',
      'Error handling'
    ],
    tools: ['Vitest', 'React Testing Library', 'MSW']
  },

  // Integration tests (20% of tests)
  integration: {
    coverage: '>80%',
    focus: [
      'Component interactions',
      'API integrations',
      'File system operations',
      'Git operations',
      'AI agent workflows'
    ],
    tools: ['Vitest', 'Playwright', 'Docker']
  },

  // E2E tests (10% of tests)
  e2e: {
    coverage: 'Critical paths',
    focus: [
      'Complete user workflows',
      'Cross-browser compatibility',
      'Performance under load',
      'Error recovery scenarios'
    ],
    tools: ['Playwright', 'Cypress']
  }
};
```

---

## Maintenance & Monitoring

### Health Checks & Monitoring
```typescript
// Application health monitoring
export class HealthMonitor {
  private healthChecks: Map<string, HealthCheck> = new Map();
  private alertThresholds: AlertThresholds;

  constructor() {
    this.setupHealthChecks();
    this.alertThresholds = {
      errorRate: 0.05,        // 5% error rate
      responseTime: 2000,     // 2 second response time
      memoryUsage: 0.8,       // 80% memory usage
      diskUsage: 0.9          // 90% disk usage
    };
  }

  private setupHealthChecks(): void {
    // API connectivity check
    this.healthChecks.set('api-connectivity', {
      name: 'API Connectivity',
      check: async () => {
        const response = await fetch('/api/health');
        return response.ok;
      },
      interval: 30000, // 30 seconds
      critical: true
    });

    // File system check
    this.healthChecks.set('file-system', {
      name: 'File System',
      check: async () => {
        try {
          const fs = await getFS();
          await fs.promises.readdir('/repo');
          return true;
        } catch {
          return false;
        }
      },
      interval: 60000, // 1 minute
      critical: true
    });

    // Git operations check
    this.healthChecks.set('git-operations', {
      name: 'Git Operations',
      check: async () => {
        try {
          await getCurrentBranch();
          return true;
        } catch {
          return false;
        }
      },
      interval: 120000, // 2 minutes
      critical: false
    });
  }

  async runHealthChecks(): Promise<HealthReport> {
    const results: HealthCheckResult[] = [];
    
    for (const [id, check] of this.healthChecks) {
      try {
        const startTime = performance.now();
        const isHealthy = await check.check();
        const duration = performance.now() - startTime;
        
        results.push({
          id,
          name: check.name,
          status: isHealthy ? 'healthy' : 'unhealthy',
          duration,
          critical: check.critical,
          timestamp: new Date()
        });
      } catch (error) {
        results.push({
          id,
          name: check.name,
          status: 'error',
          error: error.message,
          critical: check.critical,
          timestamp: new Date()
        });
      }
    }

    return {
      overall: this.calculateOverallHealth(results),
      checks: results,
      timestamp: new Date()
    };
  }
}
```

### Logging & Debugging System
```typescript
// Comprehensive logging system
export class Logger {
  private static instance: Logger;
  private logLevel: LogLevel = 'info';
  private logStore: LogEntry[] = [];
  private maxLogEntries: number = 1000;

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  // Structured logging methods
  debug(message: string, data?: any, context?: string): void {
    this.log('debug', message, data, context);
  }

  info(message: string, data?: any, context?: string): void {
    this.log('info', message, data, context);
  }

  warn(message: string, data?: any, context?: string): void {
    this.log('warn', message, data, context);
  }

  error(message: string, error?: Error, context?: string): void {
    this.log('error', message, error, context);
  }

  private log(level: LogLevel, message: string, data?: any, context?: string): void {
    const entry: LogEntry = {
      id: generateId(),
      level,
      message,
      data,
      context,
      timestamp: new Date(),
      stack: level === 'error' ? new Error().stack : undefined
    };

    // Add to store
    this.logStore.push(entry);
    
    // Maintain max entries
    if (this.logStore.length > this.maxLogEntries) {
      this.logStore.shift();
    }

    // Console output with formatting
    this.outputToConsole(entry);

    // Send to external logging service in production
    if (import.meta.env.PROD) {
      this.sendToLoggingService(entry);
    }
  }

  // Export logs for debugging
  exportLogs(filter?: LogFilter): string {
    const filteredLogs = filter ? this.filterLogs(filter) : this.logStore;
    
    return filteredLogs.map(entry => 
      `[${entry.timestamp.toISOString()}] [${entry.level.toUpperCase()}] ${entry.context ? `[${entry.context}] ` : ''}${entry.message}${
        entry.data ? `\nData: ${JSON.stringify(entry.data, null, 2)}` : ''
      }${
        entry.stack ? `\nStack: ${entry.stack}` : ''
      }`
    ).join('\n\n');
  }
}

// Usage throughout the application
const logger = Logger.getInstance();

// In components
const MyComponent: React.FC = () => {
  useEffect(() => {
    logger.info('Component mounted', { componentName: 'MyComponent' }, 'React');
    
    return () => {
      logger.info('Component unmounted', { componentName: 'MyComponent' }, 'React');
    };
  }, []);

  const handleAction = async () => {
    try {
      logger.debug('Starting action', { action: 'handleAction' }, 'MyComponent');
      
      await performAction();
      
      logger.info('Action completed successfully', { action: 'handleAction' }, 'MyComponent');
    } catch (error) {
      logger.error('Action failed', error, 'MyComponent');
      throw error;
    }
  };
};
```

---

## Final Notes & Recommendations

### For New Developers

#### 1. Getting Started Checklist
- [ ] Read this technical guide completely
- [ ] Set up development environment (Node.js 18+, npm/yarn)
- [ ] Clone repository and install dependencies
- [ ] Configure API keys (Anthropic, GitHub)
- [ ] Run tests to ensure everything works
- [ ] Start development server and explore the interface
- [ ] Create a test project to understand the workflow
- [ ] Review code examples and patterns
- [ ] Understand the AI agent system
- [ ] Practice with file operations and Git integration

#### 2. Development Workflow
1. **Always start with tests** - Write tests before implementing features
2. **Follow TypeScript strictly** - Use proper types for all interfaces
3. **Implement error handling** - Every operation should have error handling
4. **Add debug logging** - Use the Logger class for all significant operations
5. **Document complex logic** - Add comments for non-obvious code
6. **Test across browsers** - Ensure compatibility with major browsers
7. **Monitor performance** - Use the PerformanceMonitor for optimization
8. **Security first** - Validate all inputs and sanitize outputs

#### 3. Common Pitfalls to Avoid
- **Don't skip Buffer initialization** - Always ensure Buffer is ready before Git operations
- **Don't ignore file system events** - Always handle file watcher callbacks
- **Don't create duplicate tasks** - Check for existing tasks before creation
- **Don't forget error boundaries** - Wrap components in error boundaries
- **Don't hardcode configuration** - Use the ConfigManager for all settings
- **Don't skip validation** - Validate all user inputs and API responses
- **Don't ignore memory leaks** - Clean up event listeners and subscriptions
- **Don't skip testing** - Maintain high test coverage for reliability

### For System Administrators

#### 1. Deployment Checklist
- [ ] Configure environment variables
- [ ] Set up SSL certificates
- [ ] Configure CORS policies
- [ ] Set up monitoring and alerting
- [ ] Configure backup systems
- [ ] Test disaster recovery procedures
- [ ] Set up log aggregation
- [ ] Configure rate limiting
- [ ] Test security measures
- [ ] Document operational procedures

#### 2. Monitoring & Maintenance
- **Daily**: Check error rates, performance metrics, system health
- **Weekly**: Review logs, update dependencies, check security alerts
- **Monthly**: Performance optimization, capacity planning, security audit
- **Quarterly**: Architecture review, technology updates, disaster recovery testing

### Support & Resources

#### 1. Documentation
- **API Documentation**: `/docs/api` - Complete API reference
- **Component Documentation**: `/docs/components` - Component usage guide
- **Troubleshooting Guide**: This document, section 14
- **Performance Guide**: `/docs/performance` - Optimization strategies

#### 2. Community & Support
- **GitHub Issues**: Report bugs and request features
- **Discussions**: Ask questions and share ideas
- **Wiki**: Community-maintained documentation
- **Discord**: Real-time community support

#### 3. Contributing Guidelines
- Follow the established code patterns and architecture
- Write comprehensive tests for new features
- Update documentation for any API changes
- Use the provided TypeScript interfaces
- Follow the Git workflow with proper branch naming
- Add performance considerations for new features
- Implement proper error handling and recovery

---

This comprehensive technical guide serves as the definitive reference for the Multi-Agent Collaborative Code Experimentation Platform. It covers every aspect of the system from high-level architecture to implementation details, providing future developers with all the information needed to understand, maintain, and extend the platform effectively.

The guide is designed to be:
- **Complete**: Covers all aspects of the system
- **Practical**: Includes working code examples
- **Maintainable**: Easy to update as the system evolves
- **Accessible**: Clear explanations for developers of all levels
- **Production-ready**: Includes deployment and monitoring guidance

For any questions or clarifications not covered in this guide, please refer to the inline code documentation and TypeScript type definitions throughout the codebase.