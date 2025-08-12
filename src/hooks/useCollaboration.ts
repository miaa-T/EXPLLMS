
import { useState, useCallback } from 'react';
import { listFiles, readFile, writeFile } from '../utils/fsUtils';
import { callAnthropic } from '../utils/anthropic';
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
        // Simple text replacement (in a real implementation, use Monaco's edit operations)
        lines.splice(
          range.startLineNumber - 1,
          range.endLineNumber - range.startLineNumber + 1,
          ...text.split('\n')
        );
        return { ...file, content: lines.join('\n') };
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

    addMessage({
      agentId: 'user',
      content: 'Code change approved and applied.',
      type: 'message',
    });
  }, [edits, addMessage]);

  const rejectEdit = useCallback((editId: string) => {
    setEdits(prev => prev.map(e => 
      e.id === editId ? { ...e, status: 'rejected' as const } : e
    ));

    addMessage({
      agentId: 'user',
      content: 'Code change rejected.',
      type: 'message',
    });
  }, [addMessage]);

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
    setIsCollaborating(true);

    // Build a context-rich message array for /api/chat
    const userMessage = {
      sender: 'user',
      content: `You are a ${agent.name} (${agent.role}).\n\nYour assigned task: ${taskDescription}\n\nCurrent file: ${activeFile.name}\nFile path: ${activeFile.path}\nCurrent file content:\n${activeFile.content}\n\nProject files:\n${files.map(f => f.path).join(', ')}\n\nIf you need to add or modify code, provide only the code to insert, and a short reason.`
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
    }
    setIsCollaborating(false);
  }, [agents, activeFile, files, proposeEdit, addMessage]);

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
    addMessage({
      agentId: 'orchestrator',
      content: `Task assigned to ${agents.find((a: AIAgent) => a.id === task.assignedTo)?.name}: ${task.title}`,
      type: 'task-assignment',
    });
    // Immediately trigger agent to work on the task
    setTasks(prev => prev.map((t: Task) => t.id === newTask.id ? { ...t, status: 'in-progress' } : t));
    await simulateAIContribution(task.assignedTo, task.title + (task.description ? (': ' + task.description) : ''));
    // After agent proposes edit, keep as in-progress until approved
  }, [addMessage, agents, simulateAIContribution]);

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
    loadFilesFromFS, // expose for use after repo/branch setup
  };
};