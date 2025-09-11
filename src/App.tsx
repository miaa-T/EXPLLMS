import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Button } from './components/Button';
import { ApiKeyModal } from './components/ApiKeyModal';
import { GitHubRepoInitPanel } from './components/GitHubRepoInitPanel';
import { useCollaboration } from './hooks/useCollaboration';
import { getInitialCode } from './utils/initialCode';
import { CodeEditor } from './components/CodeEditor';
import { ChatInterface } from './components/ChatInterface';
import { AgentPanel } from './components/AgentPanel';
import { VersionControl } from './components/VersionControl';
import { MultiFileEditor } from './components/MultiFileEditor';
import { Code, MessageSquare, Users, GitBranch, TestTube } from 'lucide-react';
import { CommitPushPanel } from './components/CommitPushPanel';
import { useMultiFileProject } from './hooks/useMultiFileProject';
import { ToastContainer } from 'react-toastify';
import { TestPanel } from './components/TestPanel';
import 'react-toastify/dist/ReactToastify.css';
import { AgentCreationDemo } from './components/AgentCreationDemo';
import TestExecutionPanel from './components/TestExecutionPanel';

// Removed GitInitPanel and AgentBranchPanel
import { extractTaskAssignment } from './utils/anthropic';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[App Debug] ${message}`, data || '');
}

function App() {
  const [llmConfig, setLlmConfig] = useState<{ provider: string; apiKey: string } | null>(null);
  const [output, setOutput] = useState<string>('');
  // Always call hooks in the same order
  const {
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
    createTask,
    proposeEdit,
    approveEdit,
    rejectEdit,
    commentOnEdit,
    pushEditToBranch,
    createSnapshot,
    simulateAIContribution,
    updateFileContent,
    addFile,
    loadFilesFromFS,
  } = useCollaboration();

  // Track if repo is ready, agent branch is ready, and git is ready
  const [repoOwner, setRepoOwner] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [currentBranch, setCurrentBranch] = useState('main');
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [initialCodeLoaded, setInitialCodeLoaded] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [selectedAgentForVC, setSelectedAgentForVC] = useState<string | null>(null);

  // Multi-file project management
  const multiFileProject = useMultiFileProject();
  const [useMultiFileMode] = useState(true); // Always use multi-file mode

  useEffect(() => {
    debugLog('App component mounted, checking for stored LLM config...');
    const provider = localStorage.getItem('llmProvider');
    const apiKey = localStorage.getItem('llmApiKey');
    if (provider && apiKey) {
      debugLog('Found stored LLM config:', { provider });
      setLlmConfig({ provider, apiKey });
    }
  }, []);

  // Load files from FS when repo is ready
  useEffect(() => {
    if (githubToken && repoOwner && !initialCodeLoaded && files.length === 0) {
      debugLog('Repository ready, loading files from filesystem...');
      
      // First, ensure initial code is loaded into the editor state
      debugLog('No files in state, loading initial code directly...');
      const codeFiles = getInitialCode();
      let newFiles: any[] = [];
      Object.entries(codeFiles).forEach(([path, content]) => {
        const fileName = path.split('/').pop() || path;
        const fileId = path; // Use path as ID for consistency
        const newFile = {
          id: fileId,
          name: fileName,
          language: fileName.endsWith('.js') ? 'javascript' : fileName.endsWith('.md') ? 'markdown' : 'plaintext',
          content,
          path: `/repo/${path}`,
        };
        newFiles.push(newFile);
      });
      
      // Add all files at once
      newFiles.forEach(file => addFile(file));
      
      // Set active file after a short delay to ensure files are added
      setTimeout(() => {
        const appFile = newFiles.find(f => f.name === 'app.js');
        if (appFile) {
          setActiveFileId(appFile.id);
          debugLog('Active file set to app.js:', appFile.id);
        } else if (newFiles.length > 0) {
          setActiveFileId(newFiles[0].id);
          debugLog(`Active file set to ${newFiles[0].name}:`, newFiles[0].id);
        }
      }, 200);
      
      setInitialCodeLoaded(true);
    }
  }, [githubToken, repoOwner, initialCodeLoaded, files.length, addFile, setActiveFileId]);

  // Ensure active file is set when files are available but no active file is selected
  useEffect(() => {
    if (files.length > 0 && !activeFileId) {
      debugLog('Files available but no active file set, setting default active file...');
      const appFile = files.find(f => f.name === 'app.js');
      if (appFile) {
        setActiveFileId(appFile.id);
        debugLog('Active file set to app.js:', appFile.id);
      } else if (files.length > 0) {
        setActiveFileId(files[0].id);
        debugLog(`Active file set to ${files[0].name}:`, files[0].id);
      }
    }
  }, [files, activeFileId, setActiveFileId]);

  // Force load initial code if no files are present after component mount
  useEffect(() => {
    if (!initialCodeLoaded && files.length === 0 && !githubToken) {
      debugLog('No files loaded and no GitHub setup, forcing initial code load...');
      const codeFiles = getInitialCode();
      Object.entries(codeFiles).forEach(([path, content]) => {
        const fileName = path.split('/').pop() || path;
        const fileId = path;
        const newFile = {
          id: fileId,
          name: fileName,
          language: fileName.endsWith('.js') ? 'javascript' : fileName.endsWith('.md') ? 'markdown' : 'plaintext',
          content,
          path: `/repo/${path}`,
        };
        addFile(newFile);
      });
      
      setTimeout(() => {
        const appFileId = 'app.js';
        setActiveFileId(appFileId);
        debugLog('Active file set to app.js after force load');
      }, 100);
      
      setInitialCodeLoaded(true);
    }
  }, [files.length, initialCodeLoaded, githubToken, addFile, setActiveFileId]);

  // Handler for when GitHubRepoInitPanel completes
  const handleRepoReady = (repo: string, owner: string, token: string) => {
    debugLog('Repository ready callback triggered', { repo, owner });
    setRepoName(repo);
    setRepoOwner(owner);
    setGithubToken(token);
    setCurrentBranch('Orchestrator'); // Set to Orchestrator branch instead of main
    setRepoUrl(`https://github.com/${owner}/${repo}.git`);
    
    setShowCommitModal(true);
  };

  // Handler for closing commit modal without committing
  const handleCloseCommitModal = () => {
    debugLog('Closing commit modal without committing');
    setShowCommitModal(false);
  };

  // Handle multi-file editor operations
  const handleMultiFileContentChange = useCallback((fileId: string, content: string) => {
    multiFileProject.updateFileContent(fileId, content);
  }, [multiFileProject]);

  const handleMultiFileRun = useCallback((fileId: string, content: string) => {
    // For now, use the same run logic as the single-file editor
    setOutput('Running multi-file code...');
    // TODO: Implement multi-file execution logic
  }, []);


  // Handler for when commit is completed
  const handleCommitCompleted = () => {
    debugLog('Commit completed, keeping modal open for additional operations');
    // Don't close the modal automatically - let user decide
  };

  // Handler for opening version control for a specific agent
  const handleOpenVersionControl = (agentId: string) => {
    debugLog('Opening version control for agent:', agentId);
    setSelectedAgentForVC(agentId);
    setShowCommitModal(true);
  };

  // Handler for when GitInitPanel completes
  // Removed agentBranchReady, gitReady, and repoName state
  // Removed handleAgentBranchReady and handleGitInit

  if (!llmConfig) {
    debugLog('No LLM config found, showing API key modal');
    return <ApiKeyModal onSave={(provider, apiKey) => setLlmConfig({ provider, apiKey })} />;
  }

  // Always show main UI after repo is set up
  if (!githubToken || !repoOwner) {
    debugLog('No GitHub config found, showing repo init panel');
    return <GitHubRepoInitPanel onReady={handleRepoReady} />;
  }

  const handleSendMessage = async (content: string) => {
    console.log('[App] User message received:', content);
    addMessage({
      agentId: 'user',
      content,
      type: 'message',
    });

    // Enhanced task assignment extraction with better error handling
    try {
      console.log('[App] Attempting task assignment extraction...');
      const config = {
        apiKey: llmConfig.apiKey,
        provider: llmConfig.provider,
      };
      
      console.log('[App] Config for task extraction:', { 
        hasApiKey: !!config.apiKey, 
        provider: config.provider 
      });
      
      const result = await extractTaskAssignment({ message: content, config });
      console.log('[App] Task assignment extraction result:', result);
      
      if (result && result.assignedTo && result.title) {
        console.log('[App] Task assignment extracted:', result);
        
        // Verify the agent exists
        const targetAgent = agents.find(a => a.id === result.assignedTo);
        if (!targetAgent) {
          console.log('[App] Agent not found for ID:', result.assignedTo);
          console.log('[App] Available agents:', agents.map(a => ({ id: a.id, name: a.name })));
          addMessage({
            agentId: 'orchestrator',
            content: `Error: Could not find agent with ID "${result.assignedTo}". Available agents: ${agents.map(a => a.name).join(', ')}`,
            type: 'message',
          });
          return;
        }
        
        console.log('[App] Creating task for agent:', targetAgent.name);
        await createTask({
          assignedTo: result.assignedTo,
          title: result.title,
          description: result.description || '',
          priority: 'medium',
          status: 'pending',
        }, true); // Auto-start the task
        
        console.log('[App] Task created successfully');
        addMessage({
          agentId: 'orchestrator',
          content: `Task "${result.title}" assigned to ${targetAgent.name}.`,
          type: 'task-assignment',
        });
        return;
      }
      console.log('[App] No task assignment detected, proceeding with fallback');
    } catch (err) {
      console.log('[App] Task assignment extraction failed:', err);
      // Continue with fallback orchestrator message
    }

    // Fallback to previous orchestrator message logic
    setTimeout(() => {
      if (content.toLowerCase().includes('task') || 
          content.toLowerCase().includes('assign') || 
          content.toLowerCase().includes('create') || 
          content.toLowerCase().includes('implement') || 
          content.toLowerCase().includes('add') || 
          content.toLowerCase().includes('build') || 
          content.toLowerCase().includes('make')) {
        addMessage({
          agentId: 'orchestrator',
          content: 'I understand you want to create something. The task assignment system may need configuration. Please check the browser console for details, or use the Agent Panel on the right to create specific tasks manually.',
          type: 'message',
        });
      } else if (content.toLowerCase().includes('code') || content.toLowerCase().includes('implement')) {
        addMessage({
          agentId: 'orchestrator',
          content: 'Great! I\'ll coordinate with the development team. You can request specific contributions by clicking the play button next to each agent.',
          type: 'message',
        });
      } else {
        addMessage({
          agentId: 'orchestrator',
          content: 'I understand. I\'m here to help coordinate the development process. Try asking me to "create a login form" or "add error handling" and I\'ll assign it to the right team member. Check the browser console for debugging information.',
          type: 'message',
        });
      }
    }, 1000);
  };

  // Add a button to reconfigure API
  const handleReconfigure = () => {
    debugLog('Reconfiguring API settings...');
    localStorage.removeItem('llmProvider');
    localStorage.removeItem('llmApiKey');
    setLlmConfig(null);
  };

  // Example author info (customize as needed)
  const author = {
    name: repoOwner || 'Agent',
    email: repoOwner ? `${repoOwner}@users.noreply.github.com` : 'agent@users.noreply.github.com',
  };

  debugLog('Rendering main app interface', { 
    filesCount: files.length, 
    activeFileId, 
    activeFileName: activeFile?.name 
  });

  return (
    <div className="h-screen bg-gray-100 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <Code size={24} className="text-blue-600" />
              <h1 className="text-xl font-bold text-gray-900">Collaborative Code Editor</h1>
            </div>
            <div className="text-sm text-gray-500">
              Multi-Agent Development Environment {repoName && `- ${repoName}`}
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <Users size={16} />
              <span>{agents.filter(a => a.isActive).length} active agents</span>
            </div>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <MessageSquare size={16} />
              <span>{messages.length} messages</span>
            </div>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <GitBranch size={16} />
              <span>{snapshots.length} snapshots</span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              className="px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 border border-blue-200 text-xs flex items-center space-x-1"
              onClick={() => setShowTestPanel(true)}
            >
              <TestTube size={14} />
              <span>Run Tests</span>
            </button>
            <button
              className="px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 border border-blue-200 text-xs"
              onClick={handleReconfigure}
            >
              Change API Provider
            </button>
          </div>
        </div>
      </header>
      
      {/* Test Execution Panel Modal */}
      {showTestPanel && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <TestExecutionPanel onClose={() => setShowTestPanel(false)} />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Code Editor */}
        <div className="flex-1 flex flex-col">
          <MultiFileEditor
            files={files}
            activeFileId={activeFileId}
            onActiveFileChange={setActiveFileId}
            onContentChange={updateFileContent}
            onAddFile={addFile}
            onRunCode={handleMultiFileRun}
            edits={edits}
            agents={agents}
            onApproveEdit={approveEdit}
            onRejectEdit={rejectEdit}
            onCommentOnEdit={commentOnEdit}
            onPushEditToBranch={pushEditToBranch}
            output={output}
            setOutput={setOutput}
          />
          
          {/* Commit & Push Panel as Modal */}
          {showCommitModal && (
            <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
              <div className="bg-transparent rounded-lg shadow-lg max-w-lg w-full">
                <CommitPushPanel
                  agentBranch={selectedAgentForVC ? 
                    (selectedAgentForVC === 'orchestrator' ? 'Orchestrator' : 
                     `${agents.find(a => a.id === selectedAgentForVC)?.role}-${selectedAgentForVC}`) : 
                    currentBranch}
                  author={author}
                  token={githubToken}
                  owner={repoOwner}
                  repo={repoName}
                  repoUrl={repoUrl}
                  onCommitted={handleCommitCompleted}
                  onClose={() => {
                    setShowCommitModal(false);
                    setSelectedAgentForVC(null);
                  }}
                />
              </div>
            </div>
          )}
          {/* Version Control */}
          <VersionControl
            snapshots={snapshots}
            onCreateSnapshot={createSnapshot}
          />
        </div>

        {/* Middle Panel - Tests and Chat */}
        <div className="w-96 border-l border-gray-200 flex flex-col">
          <TestPanel
            currentFile={activeFileId ? files.find(f => f.id === activeFileId)?.path : undefined}
            fileContent={activeFileId ? files.find(f => f.id === activeFileId)?.content : undefined}
            onTestGenerated={async (testCode, testFilePath) => {
              try {
                // Get current file info
                const currentFile = files.find(f => f.id === activeFileId);
                if (!currentFile) {
                  toast.error('Could not determine current file');
                  return;
                }
                
                // Create file path in the same directory as the source file
                const dirPath = currentFile.path.substring(0, currentFile.path.lastIndexOf('/'));
                const fullPath = `${dirPath}/${testFilePath}`;
                
                debugLog('Handling test file generation:', { fullPath, currentFile: currentFile.path });
                
                // Create empty test file first with placeholder content
                const emptyFileData = {
                  id: fullPath,
                  name: testFilePath,
                  path: fullPath,
                  content: '// Test file placeholder - tests being generated...\n',
                  language: testFilePath.endsWith('.tsx') || testFilePath.endsWith('.ts') ? 'typescript' : 'javascript'
                };
                
                try {
                  // Create empty test file first
                  await addFile(emptyFileData);
                  debugLog('Empty test file created successfully');
                  
                  // Set as active file immediately
                  setActiveFileId(fullPath);
                  
                  // Brief delay before updating with actual test content
                  await new Promise(resolve => setTimeout(resolve, 500));
                  
                  // Update with actual test content
                  await updateFileContent(fullPath, testCode);
                  
                  toast.success('Test file created and updated successfully');
                } catch (fsError) {
                  console.error('FileSystem error:', fsError);
                  toast.error('Failed to create test file in filesystem');
                }
                
              } catch (error) {
                console.error('Error in test generation:', error);
                toast.error('Failed to handle test generation');
              }
            }}
          />
          <ChatInterface
            messages={messages}
            agents={agents}
            edits={edits}
            onSendMessage={handleSendMessage}
            onApproveEdit={approveEdit}
            onRejectEdit={rejectEdit}
            isCollaborating={isCollaborating}
          />
        </div>

        {/* Right Panel - Agents */}
        <AgentPanel
          agents={agents}
          tasks={tasks}
          onCreateTask={createTask}
          onSimulateContribution={simulateAIContribution}
          isCollaborating={isCollaborating}
          onOpenVersionControl={handleOpenVersionControl}
        />
      </div>
      <ToastContainer
        position="bottom-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="dark"
      />
    </div>
  );
}

export default App;
