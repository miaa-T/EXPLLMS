export interface AIAgent {
  id: string;
  name: string;
  role: 'frontend' | 'backend' | 'architect' | 'tester' | 'orchestrator';
  color: string;
  isActive: boolean;
}

export interface CodeFile {
  id: string;
  name: string;
  language: string;
  content: string;
  path: string;
}

export interface CodeEdit {
  id: string;
  agentId: string;
  fileId: string;
  timestamp: Date;
  changes: {
    range: {
      startLineNumber: number;
      startColumn: number;
      endLineNumber: number;
      endColumn: number;
    };
    text: string;
  };
  status: 'pending' | 'approved' | 'rejected';
  reason: string;
}

export interface ChatMessage {
  id: string;
  agentId: string;
  content: string;
  timestamp: Date;
  type: 'message' | 'code-suggestion' | 'task-assignment' | 'approval-request';
  linkedEditId?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  assignedTo: string;
  status: 'pending' | 'in-progress' | 'completed' | 'blocked';
  priority: 'low' | 'medium' | 'high';
  createdAt: Date;
  todoList?: any;
  content?: string;
  blockedBy?: string;
  metadata?: Record<string, any>;
}

export interface ProjectSnapshot {
  id: string;
  name: string;
  timestamp: Date;
  files: CodeFile[];
  description: string;
}

// Re-export creation types
export * from './creation';
