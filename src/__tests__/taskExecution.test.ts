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
    content: '```javascript\n// Enhanced code\nconsole.log("AI enhanced code");\n```\n\nReason: Added enhancement for better functionality',
    responses: [{
      model: 'frontend',
      content: '```javascript\n// Enhanced code\nconsole.log("AI enhanced code");\n```\n\nReason: Added enhancement for better functionality'
    }]
  }),
}));

vi.mock('../utils/gitClient', () => ({
  createAgentBranch: vi.fn().mockResolvedValue('frontend-agent-1'),
  commitAll: vi.fn().mockResolvedValue('abc123'),
  pushBranch: vi.fn().mockResolvedValue(undefined),
  checkoutBranch: vi.fn().mockResolvedValue(undefined),
}));

describe('Enhanced Task Execution System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('llmApiKey', 'test-key');
    localStorage.setItem('llmProvider', 'anthropic');
  });

  it('should execute specific task when run button is clicked', async () => {
    const { result } = renderHook(() => useCollaboration());

    // Add a file first
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("original code");',
        path: '/repo/test.js',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'test.js');
    });

    // Create a specific task
    await act(async () => {
      await result.current.createTask({
        title: 'Enhance UI Components',
        description: 'Improve the user interface components with better styling',
        assignedTo: 'frontend-dev',
        priority: 'high',
        status: 'pending',
      });
    });

    const taskId = result.current.tasks[0].id;

    // Execute the specific task
    await act(async () => {
      await result.current.simulateAIContribution(
        'frontend-dev', 
        'Enhance UI Components: Improve the user interface components with better styling',
        taskId
      );
    });

    // Verify task was marked as in-progress
    expect(result.current.tasks[0].status).toBe('in-progress');
    
    // Verify edit was proposed
    expect(result.current.edits).toHaveLength(1);
    expect(result.current.edits[0].agentId).toBe('frontend-dev');
    expect(result.current.edits[0].reason).toContain('enhancement');
  });

  it('should handle task auto-start when created with autoStart flag', async () => {
    const { result } = renderHook(() => useCollaboration());

    // Add a file first
    act(() => {
      result.current.addFile({
        name: 'app.js',
        language: 'javascript',
        content: 'function app() { return "Hello"; }',
        path: '/repo/app.js',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'app.js');
    });

    // Create task with auto-start
    await act(async () => {
      await result.current.createTask({
        title: 'Add Error Handling',
        description: 'Implement comprehensive error handling',
        assignedTo: 'backend-dev',
        priority: 'medium',
        status: 'pending',
      }, true); // Auto-start flag
    });

    // Wait for async operations
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 200));
    });

    // Verify task was processed
    expect(result.current.tasks[0].status).toBe('in-progress');
  });

  it('should include existing code context in AI prompts', async () => {
    const { callAnthropic } = await import('../utils/anthropic');
    const { result } = renderHook(() => useCollaboration());

    // Add a file with existing code
    act(() => {
      result.current.addFile({
        name: 'component.jsx',
        language: 'javascript',
        content: 'function MyComponent() {\n  return <div>Hello World</div>;\n}',
        path: '/repo/component.jsx',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'component.jsx');
    });

    // Execute task
    await act(async () => {
      await result.current.simulateAIContribution(
        'frontend-dev',
        'Enhance component with better styling'
      );
    });

    // Verify AI was called with context
    expect(callAnthropic).toHaveBeenCalledWith({
      messages: [expect.objectContaining({
        content: expect.stringContaining('function MyComponent()')
      })],
      config: expect.any(Object)
    });

    // Verify context includes enhancement instructions
    const callArgs = vi.mocked(callAnthropic).mock.calls[0][0];
    expect(callArgs.messages[0].content).toContain('ENHANCE and IMPROVE the existing code');
    expect(callArgs.messages[0].content).toContain('build upon existing code');
  });

  it('should handle role-specific enhancement prompts', async () => {
    const { callAnthropic } = await import('../utils/anthropic');
    const { result } = renderHook(() => useCollaboration());

    // Add a file
    act(() => {
      result.current.addFile({
        name: 'api.js',
        language: 'javascript',
        content: 'function fetchData() { return fetch("/api/data"); }',
        path: '/repo/api.js',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'api.js');
    });

    // Test backend role
    await act(async () => {
      await result.current.simulateAIContribution(
        'backend-dev',
        'Improve API performance'
      );
    });

    const backendCall = vi.mocked(callAnthropic).mock.calls[0][0];
    expect(backendCall.messages[0].content).toContain('Focus on API design, data handling, performance');

    vi.clearAllMocks();

    // Test architect role
    await act(async () => {
      await result.current.simulateAIContribution(
        'architect',
        'Improve code structure'
      );
    });

    const architectCall = vi.mocked(callAnthropic).mock.calls[0][0];
    expect(architectCall.messages[0].content).toContain('Focus on code structure, design patterns, modularity');
  });

  it('should properly clean up comments in generated code', async () => {
    const { callAnthropic } = await import('../utils/anthropic');
    vi.mocked(callAnthropic).mockResolvedValueOnce({
      content: "```javascript\n'''This is a bad comment\nconsole.log('test');\n```\n\nReason: Test enhancement",
      responses: []
    });

    const { result } = renderHook(() => useCollaboration());

    // Add a file
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("original");',
        path: '/repo/test.js',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'test.js');
    });

    // Execute task
    await act(async () => {
      await result.current.simulateAIContribution(
        'frontend-dev',
        'Add comments'
      );
    });

    // Verify ''' comments were replaced with //
    const edit = result.current.edits[0];
    expect(edit.changes.text).toContain('//This is a bad comment');
    expect(edit.changes.text).not.toContain("'''");
  });

  it('should handle task failure and mark as blocked', async () => {
    const { callAnthropic } = await import('../utils/anthropic');
    vi.mocked(callAnthropic).mockRejectedValueOnce(new Error('AI service unavailable'));

    const { result } = renderHook(() => useCollaboration());

    // Add a file
    act(() => {
      result.current.addFile({
        name: 'test.js',
        language: 'javascript',
        content: 'console.log("test");',
        path: '/repo/test.js',
      });
      result.current.setActiveFileId(result.current.files[0]?.id || 'test.js');
    });

    // Create and execute task
    await act(async () => {
      await result.current.createTask({
        title: 'Test Task',
        description: 'Test task that will fail',
        assignedTo: 'frontend-dev',
        priority: 'medium',
        status: 'pending',
      });
    });

    const taskId = result.current.tasks[0].id;

    await act(async () => {
      await result.current.simulateAIContribution(
        'frontend-dev',
        'Test Task: Test task that will fail',
        taskId
      );
    });

    // Verify task was marked as blocked due to failure
    expect(result.current.tasks[0].status).toBe('blocked');
    
    // Verify error message was added
    const errorMessage = result.current.messages.find(m => 
      m.content.includes('Error generating code')
    );
    expect(errorMessage).toBeDefined();
  });
});