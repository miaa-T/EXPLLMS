import { useState, useCallback, useEffect } from 'react';
import { AIAgent, CodeFile, CodeEdit, ChatMessage, Task, ProjectSnapshot } from '../types';
import { callAnthropic } from '../utils/anthropic';
import { commitAll, createAgentBranch, pushBranch, checkoutBranch } from '../utils/gitClient';
import { writeFile, readFile } from '../utils/fsUtils';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[Collaboration Debug] ${message}`, data || '');
}

export function useCollaboration() {
  // Core state
  const [agents] = useState<AIAgent[]>([
    { id: 'orchestrator', name: 'Orchestrator', role: 'orchestrator', color: '#8B5CF6', isActive: true },
    { id: 'frontend-dev', name: 'Frontend Dev', role: 'frontend', color: '#3B82F6', isActive: true },
    { id: 'backend-dev', name: 'Backend Dev', role: 'backend', color: '#10B981', isActive: true },
    { id: 'architect', name: 'Architect', role: 'architect', color: '#F59E0B', isActive: true },
    { id: 'tester', name: 'Tester', role: 'tester', color: '#EF4444', isActive: true },
  ]);

  const [files, setFiles] = useState<CodeFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [edits, setEdits] = useState<CodeEdit[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [isCollaborating, setIsCollaborating] = useState(false);
  const [runningTasks, setRunningTasks] = useState<Set<string>>(new Set());

  const activeFile = files.find(f => f.id === activeFileId);

  // Add message
  const addMessage = useCallback((message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessage = {
      ...message,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, newMessage]);
  }, []);

  // Add file
  const addFile = useCallback(async (file: Omit<CodeFile, 'id'>) => {
    debugLog('Adding file:', file);
    const newFile: CodeFile = {
      ...file,
      id: file.path || file.name,
    };
    
    setFiles(prev => {
      const exists = prev.some(f => f.id === newFile.id);
      if (exists) {
        return prev.map(f => f.id === newFile.id ? newFile : f);
      }
      return [...prev, newFile];
    });

    try {
      await writeFile(newFile.path, newFile.content);
      debugLog('File written to filesystem:', newFile.path);
    } catch (error) {
      debugLog('Error writing file to filesystem:', error);
    }
  }, []);

  // Update file content
  const updateFileContent = useCallback(async (fileId: string, content: string) => {
    debugLog('Updating file content:', fileId);
    setFiles(prev => prev.map(f => 
      f.id === fileId ? { ...f, content } : f
    ));

    try {
      const file = files.find(f => f.id === fileId);
      if (file) {
        await writeFile(file.path, content);
        debugLog('File content updated in filesystem');
      }
    } catch (error) {
      debugLog('Error updating file in filesystem:', error);
    }
  }, [files]);

  // Create task - FIXED: Prevent duplicates and handle auto-start properly
  const createTask = useCallback(async (
    task: Omit<Task, 'id' | 'createdAt'>, 
    autoStart: boolean = false
  ) => {
    debugLog('Creating task:', { task, autoStart });
    
    // Check for duplicate tasks by title and assignedTo
    const isDuplicate = tasks.some(existingTask => 
      existingTask.title === task.title && 
      existingTask.assignedTo === task.assignedTo &&
      existingTask.status !== 'completed'
    );
    
    if (isDuplicate) {
      debugLog('Duplicate task detected, skipping creation');
      return;
    }

    const newTask: Task = {
      ...task,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      createdAt: new Date(),
    };

    setTasks(prev => [...prev, newTask]);
    debugLog('Task created:', newTask);

    // Auto-start if requested and not already running
    if (autoStart && !runningTasks.has(newTask.id)) {
      debugLog('Auto-starting task:', newTask.id);
      setTimeout(() => {
        simulateAIContribution(task.assignedTo, task.title, newTask.id);
      }, 500);
    }
  }, [tasks, runningTasks]);

  // Check if task is creation-related
  const isCreationTask = useCallback((taskDescription: string): boolean => {
    const creationKeywords = [
      'create file', 'generate file', 'new file', 'add file',
      'create component', 'generate component', 'new component',
      'create tests', 'generate tests', 'test file',
      'create directory', 'new folder', 'add folder'
    ];
    
    const lowerDesc = taskDescription.toLowerCase();
    return creationKeywords.some(keyword => lowerDesc.includes(keyword));
  }, []);

  // FIXED: Simulate AI contribution without creating duplicate tasks
  const simulateAIContribution = useCallback(async (
    agentId: string, 
    taskDescription: string, 
    taskId?: string
  ) => {
    if (isCollaborating) {
      debugLog('Already collaborating, skipping new contribution');
      return;
    }

    // Prevent duplicate task execution
    if (taskId && runningTasks.has(taskId)) {
      debugLog('Task already running, skipping:', taskId);
      return;
    }

    debugLog('Starting AI contribution:', { agentId, taskDescription, taskId });
    setIsCollaborating(true);

    if (taskId) {
      setRunningTasks(prev => new Set(prev).add(taskId));
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'in-progress' } : t
      ));
    }

    try {
      const agent = agents.find(a => a.id === agentId);
      if (!agent) {
        throw new Error(`Agent ${agentId} not found`);
      }

      // Special handling for test generation tasks
      if (agent.role === 'tester' && taskDescription.toLowerCase().includes('test')) {
        await handleTestGeneration(agentId, taskDescription, taskId);
        return;
      }

      // Regular code enhancement
      await handleCodeEnhancement(agentId, taskDescription, taskId);

    } catch (error) {
      debugLog('AI contribution failed:', error);
      
      if (taskId) {
        setTasks(prev => prev.map(t => 
          t.id === taskId ? { ...t, status: 'blocked' } : t
        ));
      }

      addMessage({
        agentId: 'orchestrator',
        content: `Error generating code: ${error instanceof Error ? error.message : String(error)}`,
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
  }, [isCollaborating, agents, runningTasks, activeFile, files]);

  // FIXED: Test generation workflow
  const handleTestGeneration = useCallback(async (
    agentId: string,
    taskDescription: string,
    taskId?: string
  ) => {
    debugLog('Handling test generation:', { agentId, taskDescription, taskId });

    if (!activeFile) {
      throw new Error('No active file to generate tests for');
    }

    const agent = agents.find(a => a.id === agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    // Add message about test generation
    addMessage({
      agentId,
      content: `Analyzing ${activeFile.name} and generating comprehensive unit tests...`,
      type: 'code-suggestion',
    });

    // Generate tests using AI
    const config = {
      apiKey: localStorage.getItem('llmApiKey') || '',
      provider: localStorage.getItem('llmProvider') || 'anthropic',
    };

    const testPrompt = `You are a testing expert. Generate comprehensive unit tests for the following code using vitest framework.

File: ${activeFile.name}
Code:
\`\`\`${activeFile.language}
${activeFile.content}
\`\`\`

Requirements:
1. Use vitest testing framework
2. Test all functions and edge cases
3. Include proper imports
4. Add meaningful test descriptions
5. Cover error handling scenarios
6. Include setup and teardown if needed
7. Mock external dependencies appropriately

Respond with ONLY the complete test code that can be directly saved to a file:`;

    const response = await callAnthropic({
      messages: [{ sender: 'user', content: testPrompt }],
      config
    });

    let testCode = '';
    if (response.responses && response.responses.length > 0) {
      testCode = response.responses[0].content;
    }

    // Clean up the response to extract just the code
    const codeMatch = testCode.match(/```(?:javascript|typescript|jsx|tsx)?\n([\s\S]*?)\n```/);
    if (codeMatch) {
      testCode = codeMatch[1];
    }

    // Add proper imports if missing
    if (!testCode.includes('import') && !testCode.includes('require')) {
      const sourceFileName = activeFile.name;
      const moduleImportPath = `./${sourceFileName.replace(/\.(ts|tsx|js|jsx)$/, '')}`;
      const importStatement = activeFile.language === 'typescript' || activeFile.language === 'tsx'
        ? `import { describe, it, expect } from 'vitest';\nimport * as testModule from '${moduleImportPath}';\n\n`
        : `const { describe, it, expect } = require('vitest');\nconst testModule = require('${moduleImportPath}');\n\n`;
      
      testCode = importStatement + testCode;
    }

    // Find the test file that was created and update it with generated content
    const sourceFileName = activeFile.name;
    const testFileName = sourceFileName.replace(/\.(js|jsx|ts|tsx)$/, '.test.$1');
    const testFilePath = activeFile.path.replace(sourceFileName, testFileName);
    
    // Find the test file in our files array
    const testFile = files.find(f => f.path === testFilePath);
    if (testFile) {
      await updateFileContent(testFile.id, testCode);
      setActiveFileId(testFile.id);
      debugLog('Test file updated with generated content');
    } else {
      debugLog('Test file not found, creating new one');
      // Create the test file if it doesn't exist
      await addFile({
        name: testFileName,
        path: testFilePath,
        content: testCode,
        language: activeFile.language
      });
      setActiveFileId(testFilePath);
    }

    // Mark task as completed
    if (taskId) {
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
    }

    addMessage({
      agentId,
      content: `✅ Generated comprehensive unit tests for ${sourceFileName}. The tests include function testing, edge cases, error handling, and proper mocking. Tests are now available in ${testFileName}.`,
      type: 'code-suggestion',
    });

    debugLog('Test generation completed successfully');
  }, [activeFile, agents, addFile, updateFileContent, addMessage]);

  // FIXED: Code enhancement workflow
  const handleCodeEnhancement = useCallback(async (
    agentId: string,
    taskDescription: string,
    taskId?: string
  ) => {
    debugLog('Handling code enhancement:', { agentId, taskDescription, taskId });

    if (!activeFile) {
      throw new Error('No active file selected for enhancement');
    }

    const agent = agents.find(a => a.id === agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    // Role-specific enhancement prompts
    const rolePrompts = {
      'frontend': 'Focus on UI components, user experience, styling, and client-side functionality. Enhance visual design, interactivity, and user interface elements.',
      'backend': 'Focus on API design, data handling, performance optimization, server-side logic, and backend architecture.',
      'architect': 'Focus on code structure, design patterns, modularity, maintainability, and overall software architecture.',
      'tester': 'Focus on error handling, edge cases, input validation, testing scenarios, and code reliability.',
      'orchestrator': 'Focus on coordination, workflow optimization, and overall project organization.'
    };

    const rolePrompt = rolePrompts[agent.role as keyof typeof rolePrompts] || 'Enhance the code based on best practices.';

    const enhancementPrompt = `You are a ${agent.role} expert. ENHANCE and IMPROVE the existing code below.

Current file: ${activeFile.name}
Task: ${taskDescription}

Role guidance: ${rolePrompt}

IMPORTANT: 
- Build upon the existing code, don't replace it entirely
- Make meaningful improvements that add value
- Maintain existing functionality while enhancing it
- Focus on your role's expertise area

Current code:
\`\`\`${activeFile.language}
${activeFile.content}
\`\`\`

Provide the enhanced code and explain your improvements:`;

    const config = {
      apiKey: localStorage.getItem('llmApiKey') || '',
      provider: localStorage.getItem('llmProvider') || 'anthropic',
    };

    const response = await callAnthropic({
      messages: [{ sender: 'user', content: enhancementPrompt }],
      config
    });

    let enhancedCode = '';
    let reason = 'Code enhancement';

    if (response.responses && response.responses.length > 0) {
      const content = response.responses[0].content;
      
      // Extract code from response
      const codeMatch = content.match(/```(?:javascript|typescript|jsx|tsx)?\n([\s\S]*?)\n```/);
      if (codeMatch) {
        enhancedCode = codeMatch[1];
        
        // Clean up any malformed comments
        enhancedCode = enhancedCode.replace(/'''/g, '//');
        
        // Extract reason from the response
        const reasonMatch = content.match(/(?:Reason|Enhancement|Improvement):\s*([^\n]+)/i);
        if (reasonMatch) {
          reason = reasonMatch[1];
        } else {
          reason = `${agent.name}: Enhanced code for better ${agent.role} practices`;
        }
      }
    }

    if (!enhancedCode) {
      throw new Error('No enhanced code generated');
    }

    // Create edit proposal
    const edit: CodeEdit = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      agentId,
      fileId: activeFile.id,
      timestamp: new Date(),
      changes: {
        range: {
          startLineNumber: 1,
          startColumn: 1,
          endLineNumber: activeFile.content.split('\n').length,
          endColumn: 1,
        },
        text: enhancedCode,
      },
      status: 'pending',
      reason,
    };

    setEdits(prev => [...prev, edit]);

    // Mark task as completed
    if (taskId) {
      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
    }

    // Add message with edit link
    addMessage({
      agentId,
      content: `I've enhanced the code in ${activeFile.name}. ${reason}`,
      type: 'code-suggestion',
      linkedEditId: edit.id,
    });

    debugLog('Code enhancement completed, edit proposed');
  }, [activeFile, agents, addMessage]);

  // Propose edit
  const proposeEdit = useCallback((edit: Omit<CodeEdit, 'id' | 'timestamp'>) => {
    const newEdit: CodeEdit = {
      ...edit,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
    };
    setEdits(prev => [...prev, newEdit]);
  }, []);

  // Approve edit
  const approveEdit = useCallback(async (editId: string) => {
    debugLog('Approving edit:', editId);
    const edit = edits.find(e => e.id === editId);
    if (!edit) return;

    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'approved' } : e
    ));

    // Apply the edit to the file
    await updateFileContent(edit.fileId, edit.changes.text);

    addMessage({
      agentId: 'user',
      content: 'Edit approved and applied.',
      type: 'message',
      linkedEditId: editId,
    });
  }, [edits, updateFileContent, addMessage]);

  // Reject edit
  const rejectEdit = useCallback((editId: string) => {
    debugLog('Rejecting edit:', editId);
    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'rejected' } : e
    ));

    addMessage({
      agentId: 'user',
      content: 'Edit rejected.',
      type: 'message',
      linkedEditId: editId,
    });
  }, [addMessage]);

  // Comment on edit
  const commentOnEdit = useCallback((editId: string, comment: string) => {
    addMessage({
      agentId: 'user',
      content: `Comment on edit: ${comment}`,
      type: 'message',
      linkedEditId: editId,
    });
  }, [addMessage]);

  // Push edit to branch
  const pushEditToBranch = useCallback(async (editId: string) => {
    const edit = edits.find(e => e.id === editId);
    if (!edit) return;

    try {
      const agent = agents.find(a => a.id === edit.agentId);
      const branchName = await createAgentBranch(edit.agentId, agent?.role || 'agent');
      
      // Apply edit and commit
      await updateFileContent(edit.fileId, edit.changes.text);
      await commitAll({
        message: `${agent?.name}: ${edit.reason}`,
        author: { name: agent?.name || 'Agent', email: 'agent@example.com' },
        agentId: edit.agentId,
      });

      addMessage({
        agentId: edit.agentId,
        content: `Edit pushed to branch: ${branchName}`,
        type: 'message',
        linkedEditId: editId,
      });
    } catch (error) {
      debugLog('Error pushing edit to branch:', error);
    }
  }, [edits, agents, updateFileContent, addMessage]);

  // Create snapshot
  const createSnapshot = useCallback((name: string, description: string) => {
    const snapshot: ProjectSnapshot = {
      id: Date.now().toString(),
      name,
      description,
      timestamp: new Date(),
      files: [...files],
    };
    setSnapshots(prev => [...prev, snapshot]);
  }, [files]);

  return {
    agents,
    files,
    activeFileId,
    activeFile,
    setActiveFileId,
    edits,
    messages,
    tasks,
    snapshots,
    isCollaborating,
    addMessage,
    addFile,
    updateFileContent,
    createTask,
    proposeEdit,
    approveEdit,
    rejectEdit,
    commentOnEdit,
    pushEditToBranch,
    createSnapshot,
    simulateAIContribution,
  };
}