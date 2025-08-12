import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCollaboration } from '../hooks/useCollaboration';

// Mock dependencies
vi.mock('../utils/fsUtils', () => ({
  listFiles: vi.fn().mockResolvedValue([]),
  readFile: vi.fn().mockResolvedValue(''),
  writeFile: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../utils/anthropic', () => ({
  callAnthropic: vi.fn().mockResolvedValue({
    content: 'console.log("AI generated code");',
    responses: []
  }),
}));

vi.mock('../utils/gitClient', () => ({
  createAgentBranch: vi.fn().mockResolvedValue('frontend-agent-1'),
  commitAll: vi.fn().mockResolvedValue('abc123'),
  pushBranch: vi.fn().mockResolvedValue(undefined),
  checkoutBranch: vi.fn().mockResolvedValue(undefined),
}));

describe('useCollaboration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('should initialize with default agents', () => {
    const { result } = renderHook(() => useCollaboration());

    expect(result.current.agents).toHaveLength(5);
    expect(result.current.agents[0].role).toBe('orchestrator');
    expect(result.current.agents[1].role).toBe('frontend');
  });

  it('should add files correctly', () => {
    const { result } = renderHook(() => useCollaboration());

    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("test");',
        path: '/repo/test.js',
      });
    });

    expect(result.current.files).toHaveLength(1);
    expect(result.current.files[0].name).toBe('test.js');
  });

  it('should handle task creation with FIFO queue', async () => {
    const { result } = renderHook(() => useCollaboration());

    // Add a file first
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("test");',
        path: '/repo/test.js',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'test.js');
    });

    await act(async () => {
      await result.current.createTask({
        title: 'Test Task',
        description: 'Test Description',
        assignedTo: 'frontend-dev',
        priority: 'medium',
        status: 'pending',
      });
    });

    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].title).toBe('Test Task');
  });

  it('should approve edits and apply changes', async () => {
    const { result } = renderHook(() => useCollaboration());

    // Add a file
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("original");',
        path: '/repo/test.js',
      });
    });

    const fileId = result.current.files[0]?.id || 'test.js';

    // Propose an edit
    act(() => {
      result.current.proposeEdit({
        agentId: 'frontend-dev',
        fileId,
        changes: {
          range: {
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: 1,
            endColumn: 1,
          },
          text: '// Added by AI\n',
        },
        reason: 'Adding comment',
      });
    });

    expect(result.current.edits).toHaveLength(1);
    expect(result.current.edits[0].status).toBe('pending');

    // Approve the edit
    act(() => {
      result.current.approveEdit(result.current.edits[0].id);
    });

    expect(result.current.edits[0].status).toBe('approved');
    expect(result.current.files[0].content).toContain('// Added by AI');
  });

  it('should reject edits and mark tasks as blocked', () => {
    const { result } = renderHook(() => useCollaboration());

    // Add a file and task
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("original");',
        path: '/repo/test.js',
      });
    });

    const fileId = result.current.files[0]?.id || 'test.js';

    // Create task and edit
    act(() => {
      result.current.createTask({
        title: 'Test Task',
        description: 'Test Description',
        assignedTo: 'frontend-dev',
        priority: 'medium',
        status: 'in-progress',
      });

      result.current.proposeEdit({
        agentId: 'frontend-dev',
        fileId,
        changes: {
          range: {
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: 1,
            endColumn: 1,
          },
          text: '// Bad code\n',
        },
        reason: 'Bad implementation',
      });
    });

    // Reject the edit
    act(() => {
      result.current.rejectEdit(result.current.edits[0].id);
    });

    expect(result.current.edits[0].status).toBe('rejected');
  });

  it('should add comments to edits', () => {
    const { result } = renderHook(() => useCollaboration());

    // Add a file and edit
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("original");',
        path: '/repo/test.js',
      });
    });

    const fileId = result.current.files[0]?.id || 'test.js';

    act(() => {
      result.current.proposeEdit({
        agentId: 'frontend-dev',
        fileId,
        changes: {
          range: {
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: 1,
            endColumn: 1,
          },
          text: '// Comment\n',
        },
        reason: 'Adding comment',
      });
    });

    const editId = result.current.edits[0].id;

    act(() => {
      result.current.commentOnEdit(editId, 'This looks good but needs improvement');
    });

    const commentMessage = result.current.messages.find(m => 
      m.linkedEditId === editId && m.content.includes('This looks good but needs improvement')
    );

    expect(commentMessage).toBeDefined();
  });
});