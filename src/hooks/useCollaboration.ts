
import { useState, useCallback } from 'react';
import { listFiles, readFile, writeFile } from '../utils/fsUtils';
import { callAnthropic } from '../utils/anthropic';
import { createAgentBranch, commitAll, pushBranch, checkoutBranch } from '../utils/gitClient';
import { AIAgent, CodeFile, CodeEdit, ChatMessage, Task, ProjectSnapshot } from '../types';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[Collaboration Debug] ${message}`, data || '');
}

export const useCollaboration = () => {
  const [agents] = useState<AIAgent[]>([
    {
      id: 'orchestrator',
      name: 'Orchestrator',
      role: 'orchestrator',
      color: '#8B5CF6',
      isActive: true,
    },
    {
      id: 'frontend-dev',
      name: 'Frontend Dev',
      role: 'frontend',
      color: '#3B82F6',
      isActive: false,
    },
    {
      id: 'backend-dev',
      name: 'Backend Dev',
      role: 'backend',
      color: '#10B981',
      isActive: false,
    },
    {
      id: 'architect',
      name: 'Architect',
      role: 'architect',
      color: '#8B5CF6',
      isActive: false,
    },
    {
      id: 'tester',
      name: 'Tester',
      role: 'tester',
      color: '#F59E0B',
      isActive: false,
    },
  ]);

  const [files, setFiles] = useState<CodeFile[]>([]);
  // Load all files from the virtual git FS and update state
  const loadFilesFromFS = useCallback(async () => {
    debugLog('Loading files from filesystem...');
    try {
      const filePaths = await listFiles();
      debugLog(`Found ${filePaths.length} file paths:`, filePaths);
      const loadedFiles: CodeFile[] = [];
      for (const path of filePaths) {
        try {
          const content = await readFile(path);
          // Guess language from extension
          const ext = path.split('.').pop() || '';
          let language = 'plaintext';
          if (['js', 'jsx'].includes(ext)) language = 'javascript';
          else if (['ts', 'tsx'].includes(ext)) language = 'typescript';
          else if (ext === 'py') language = 'python';
          else if (ext === 'css') language = 'css';
          else if (ext === 'html') language = 'html';
          else if (ext === 'json') language = 'json';
          else if (ext === 'md') language = 'markdown';
          
          loadedFiles.push({
            id: path,
            name: path.split('/').pop() || path,
            language,
            content,
            path,
          });
          debugLog(`Loaded file: ${path} (${content.length} chars)`);
        } catch (err) {
          debugLog(`Failed to load file ${path}:`, err);
        }
      }
      setFiles(loadedFiles);
      debugLog(`Successfully loaded ${loadedFiles.length} files into state`);
    } catch (err) {
      debugLog('Error loading files from filesystem:', err);
      // If filesystem loading fails, we'll rely on the initial code being added directly
    }
  }, []);

  const [activeFileId, setActiveFileId] = useState('');
  const [edits, setEdits] = useState<CodeEdit[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      agentId: 'orchestrator',
      content: 'Welcome to the collaborative coding environment! I\'ll help coordinate tasks between different AI agents. You can assign tasks to specific roles and approve their code contributions.',
      timestamp: new Date(),
      type: 'message',
    },
  ]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [isCollaborating, setIsCollaborating] = useState(false);

  // Task queue for FIFO processing
  const [taskQueue, setTaskQueue] = useState<Task[]>([]);
  const [processingAgent, setProcessingAgent] = useState<string | null>(null);

  const activeFile = files.find(f => f.id === activeFileId);

  const addMessage = useCallback((message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessage = {
      ...message,
      id: Date.now().toString(),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, newMessage]);
  }, []);

  // Only one definition of proposeEdit, in correct order
  const proposeEdit = useCallback((edit: Omit<CodeEdit, 'id' | 'timestamp' | 'status'>) => {
    const newEdit: CodeEdit = {
      ...edit,
      id: Date.now().toString(),
      timestamp: new Date(),
      status: 'pending',
    };
    setEdits(prev => [...prev, newEdit]);
    addMessage({
      agentId: edit.agentId,
      content: `I've proposed a code change: ${edit.reason}`,
      type: 'code-suggestion',
      linkedEditId: newEdit.id,
    });
  }, [addMessage, agents]);


  const approveEdit = useCallback((editId: string) => {
    const edit = edits.find(e => e.id === editId);
    if (!edit) return;

    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'approved' as const } : e
    ));

    // Apply the edit to the file
    setFiles(prev => prev.map(file => {
      if (file.id === edit.fileId) {
        const lines = file.content.split('\n');
        const { range, text } = edit.changes;
        
        // Insert the new text at the specified range
        if (range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn) {
          // Insert at position
          const lineIndex = range.startLineNumber - 1;
          const line = lines[lineIndex] || '';
          const before = line.substring(0, range.startColumn - 1);
          const after = line.substring(range.startColumn - 1);
          lines[lineIndex] = before + text + after;
        } else {
          // Replace range
          lines.splice(
            range.startLineNumber - 1,
            range.endLineNumber - range.startLineNumber + 1,
            ...text.split('\n')
          );
        }
        
        const newContent = lines.join('\n');
        
        // Write to filesystem
        writeFile(file.path, newContent).catch(err => {
          debugLog(`Failed to write approved edit to filesystem: ${file.path}`, err);
        });
        
        return { ...file, content: newContent };
      }
      return file;
    }));

    // Mark related task as completed
    setTasks(prev => prev.map(task => {
      // If a task is in-progress and assigned to the agent who made the edit, mark as completed
      if (task.status === 'in-progress' && task.assignedTo === edit.agentId) {
        return { ...task, status: 'completed' };
      }
      return task;
    }));

    // Process next task in queue for this agent
    processNextTaskForAgent(edit.agentId);

    addMessage({
      agentId: 'user',
      content: 'Code change approved and applied.',
      type: 'message',
    });
  }, [edits, addMessage, files]);

  const rejectEdit = useCallback((editId: string) => {
    const edit = edits.find(e => e.id === editId);
    
    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'rejected' as const } : e
    ));

    // Mark related task as blocked
    if (edit) {
      setTasks(prev => prev.map(task => {
        if (task.status === 'in-progress' && task.assignedTo === edit.agentId) {
          return { ...task, status: 'blocked' };
        }
        return task;
      }));
      
      // Process next task in queue for this agent
      processNextTaskForAgent(edit.agentId);
    }

    addMessage({
      agentId: 'user',
      content: 'Code change rejected.',
      type: 'message',
    });
  }, [addMessage]);

  // Add comment to edit
  const commentOnEdit = useCallback((editId: string, comment: string) => {
    addMessage({
      agentId: 'user',
      content: `Comment on code suggestion: ${comment}`,
      type: 'message',
      linkedEditId: editId,
    });
  }, [addMessage]);

  // Push edit to agent branch
  const pushEditToBranch = useCallback(async (editId: string) => {
    const edit = edits.find(e => e.id === editId);
    if (!edit) return;

    const agent = agents.find(a => a.id === edit.agentId);
    if (!agent) return;

    try {
      // Create agent branch if it doesn't exist
      const branchName = await createAgentBranch(edit.agentId, agent.role);
      
      // Apply the edit to the file temporarily for the branch
      const file = files.find(f => f.id === edit.fileId);
      if (!file) return;
      
      const lines = file.content.split('\n');
      const { range, text } = edit.changes;
      
      if (range.startLineNumber === range.endLineNumber && range.startColumn === range.endColumn) {
        // Insert at position
        const lineIndex = range.startLineNumber - 1;
        const line = lines[lineIndex] || '';
        const before = line.substring(0, range.startColumn - 1);
        const after = line.substring(range.startColumn - 1);
        lines[lineIndex] = before + text + after;
      } else {
        // Replace range
        lines.splice(
          range.startLineNumber - 1,
          range.endLineNumber - range.startLineNumber + 1,
          ...text.split('\n')
        );
      }
      
      const newContent = lines.join('\n');
      
      // Write to filesystem
      await writeFile(file.path, newContent);
      
      // Commit and push to agent branch
      const author = { name: agent.name, email: `${agent.id}@agents.local` };
      await commitAll({ message: `${agent.role}: ${edit.reason}`, author });
      
      // Push to remote (if configured)
      try {
        const token = localStorage.getItem('githubToken');
        const repoUrl = localStorage.getItem('repoUrl');
        if (token && repoUrl) {
          await pushBranch({ branch: branchName, token, url: repoUrl });
        }
      } catch (pushError) {
        debugLog('Push to remote failed (continuing anyway):', pushError);
      }
      
      // Switch back to Orchestrator branch
      await checkoutBranch('Orchestrator');
      
      // Restore original file content
      await writeFile(file.path, file.content);
      
      addMessage({
        agentId: 'orchestrator',
        content: `Code suggestion pushed to branch: ${branchName}`,
        type: 'message',
      });
      
    } catch (error) {
      debugLog('Push to branch failed:', error);
      addMessage({
        agentId: 'orchestrator',
        content: `Failed to push to agent branch: ${error}`,
        type: 'message',
      });
    }
  }, [edits, agents, files, addMessage]);

  // Process next task for agent (FIFO)
  const processNextTaskForAgent = useCallback((agentId: string) => {
    setTaskQueue(prev => {
      const agentTasks = prev.filter(t => t.assignedTo === agentId && t.status === 'pending');
      if (agentTasks.length > 0) {
        const nextTask = agentTasks[0];
        // Mark task as in-progress
        setTasks(tasksPrev => tasksPrev.map(t => 
          t.id === nextTask.id ? { ...t, status: 'in-progress' } : t
        ));
        // Trigger AI contribution
        simulateAIContribution(agentId, nextTask.title + (nextTask.description ? ': ' + nextTask.description : ''));
        return prev.filter(t => t.id !== nextTask.id);
      }
      return prev;
    });
  }, []);

  const createSnapshot = useCallback((name: string, description: string) => {
    const snapshot: ProjectSnapshot = {
      id: Date.now().toString(),
      name,
      description,
      timestamp: new Date(),
      files: [...files],
    };
    
    setSnapshots(prev => [...prev, snapshot]);
    
    addMessage({
      agentId: 'orchestrator',
      content: `Project snapshot created: ${name}`,
      type: 'message',
    });
  }, [files, addMessage]);

  // Only one definition of simulateAIContribution, after proposeEdit
  const simulateAIContribution = useCallback(async (agentId: string, taskDescription: string) => {
    const agent = agents.find(a => a.id === agentId);
    if (!agent || !activeFile) return;
    
    // Find the most recent pending task for this agent if no specific task description provided
    let actualTaskDescription = taskDescription;
    if (taskDescription === 'Implement assigned functionality') {
      const pendingTask = tasks.find(t => t.assignedTo === agentId && t.status === 'pending');
      if (pendingTask) {
        actualTaskDescription = pendingTask.title + (pendingTask.description ? ': ' + pendingTask.description : '');
        // Mark task as in-progress
        setTasks(prev => prev.map(t => 
          t.id === pendingTask.id ? { ...t, status: 'in-progress' } : t
        ));
      }
    }
    
    setIsCollaborating(true);

    // Build a context-rich message array for /api/chat
    const userMessage = {
      sender: 'user',
      content: `You are a ${agent.name} (${agent.role}).\n\nYour assigned task: ${actualTaskDescription}\n\nCurrent file: ${activeFile.name}\nFile path: ${activeFile.path}\nCurrent file content:\n${activeFile.content}\n\nProject files:\n${files.map(f => f.path).join(', ')}\n\nIf you need to add or modify code, provide only the code to insert, and a short reason.`
    };
    const config = {
      apiKey: localStorage.getItem('llmApiKey') || '',
      provider: localStorage.getItem('llmProvider') || 'anthropic',
    };

    try {
      const result = await callAnthropic({ messages: [userMessage], config });
      // Try to split code and reason if possible
      let codeChanges = '';
      let reason = 'AI-generated code change';
      // Try to extract the frontend agent's response if present
      if (result.responses && Array.isArray(result.responses)) {
        const frontendResp = result.responses.find((r: any) => r.model === agent.role);
        if (frontendResp && typeof frontendResp.content === 'string') {
          codeChanges = frontendResp.content;
        }
      }
      if (!codeChanges && result.content) codeChanges = result.content;
      // Try to extract reason if present
      const match = codeChanges.match(/```[\w]*\n([\s\S]*?)```[\s\S]*?Reason:(.*)/i);
      if (match) {
        codeChanges = match[1].trim();
        reason = match[2].trim();
      }

      proposeEdit({
        agentId,
        fileId: activeFile.id,
        changes: {
          range: {
            startLineNumber: activeFile.content.split('\n').length + 1,
            startColumn: 1,
            endLineNumber: activeFile.content.split('\n').length + 1,
            endColumn: 1,
          },
          text: codeChanges,
        },
        reason,
      });
    } catch (err) {
      addMessage({
        agentId: 'orchestrator',
        content: `Error generating code: ${(err as Error).message}`,
        type: 'message',
      });
      
      // Mark task as blocked if it failed
      const failedTask = tasks.find(t => t.assignedTo === agentId && t.status === 'in-progress');
      if (failedTask) {
        setTasks(prev => prev.map(t => 
          t.id === failedTask.id ? { ...t, status: 'blocked' } : t
        ));
      }
    }
    setIsCollaborating(false);
  }, [agents, activeFile, files, proposeEdit, addMessage, tasks]);

  const updateFileContent = useCallback(async (fileId: string, content: string) => {
    debugLog(`Updating file content: ${fileId}`);
    setFiles(prev => prev.map(file => 
      file.id === fileId ? { ...file, content } : file
    ));
    // Find the file path and write to FS
    const file = files.find(f => f.id === fileId);
    if (file) {
      try {
        await writeFile(file.path, content);
        debugLog(`File content updated in FS: ${file.path}`);
      } catch (err) {
        debugLog(`Failed to write file to FS: ${file.path}`, err);
        // Continue anyway - file is updated in memory
      }
    }
  }, [files]);

  const addFile = useCallback((file: Omit<CodeFile, 'id'>) => {
    debugLog(`Adding new file: ${file.name}`);
    const newFile: CodeFile = (file as any).id ? file as CodeFile : {
      ...file,
      id: Date.now().toString(),
    };
    setFiles(prev => {
      // Check if file already exists to prevent duplicates
      const exists = prev.find(f => f.id === newFile.id || f.path === newFile.path || f.name === newFile.name);
      if (exists) {
        debugLog(`File already exists, skipping: ${newFile.name}`);
        return prev;
      }
      debugLog(`Adding file to state: ${newFile.name}`);
      return [...prev, newFile];
    });
    debugLog(`File added to state: ${newFile.id}`);
  }, []);

  // Correct createTask definition after simulateAIContribution, inside useCollaboration
  const createTask = useCallback(async (task: Omit<Task, 'id' | 'createdAt'>) => {
    const newTask: Task = {
      ...task,
      id: Date.now().toString(),
      createdAt: new Date(),
      status: 'pending',
    };
    
    setTasks(prev => [...prev, newTask]);
    
    // Add to task queue for FIFO processing
    setTaskQueue(prev => [...prev, newTask]);
    
    addMessage({
      agentId: 'orchestrator',
      content: `Task assigned to ${agents.find((a: AIAgent) => a.id === task.assignedTo)?.name}: ${task.title}`,
      type: 'task-assignment',
    });
    
    // Process task if agent is not busy
    if (processingAgent !== task.assignedTo) {
      setProcessingAgent(task.assignedTo);
      processNextTaskForAgent(task.assignedTo);
    }
  }, [addMessage, agents, processingAgent, processNextTaskForAgent]);

  // Set active file with proper validation
  const setActiveFileIdSafe = useCallback((fileId: string) => {
    debugLog(`Setting active file: ${fileId}`);
    const file = files.find(f => f.id === fileId);
    if (file) {
      setActiveFileId(fileId);
      debugLog(`Active file set successfully: ${file.name}`);
    } else {
      debugLog(`File not found: ${fileId}, available files:`, files.map(f => ({ id: f.id, name: f.name })));
      // If the requested file doesn't exist but we have files, set the first one
      if (files.length > 0) {
        setActiveFileId(files[0].id);
        debugLog(`Set active file to first available: ${files[0].name}`);
      }
    }
  }, [files]);

  return {
    agents,
    files,
    activeFileId,
    activeFile,
    setActiveFileId: setActiveFileIdSafe,
    edits,
    messages,
    tasks,
    snapshots,
    isCollaborating,
    addMessage,
    proposeEdit,
    approveEdit,
    rejectEdit,
    createSnapshot,
    simulateAIContribution,
    updateFileContent,
    addFile,
    createTask,
    commentOnEdit,
    pushEditToBranch,
    loadFilesFromFS, // expose for use after repo/branch setup
  };
};