import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { ApiKeyModal } from './components/ApiKeyModal';
import { GitHubRepoInitPanel } from './components/GitHubRepoInitPanel';
import { useCollaboration } from './hooks/useCollaboration';
import { getInitialCode } from './utils/initialCode';
import { ChatInterface } from './components/ChatInterface';
import { AgentPanel } from './components/AgentPanel';
import { VersionControl } from './components/VersionControl';
import { MultiFileEditor } from './components/MultiFileEditor';
import { Code, MessageSquare, Users, GitBranch, TestTube } from 'lucide-react';
import { CommitPushPanel } from './components/CommitPushPanel';

import { ToastContainer } from 'react-toastify';
import { TestPanel } from './components/TestPanel';
import 'react-toastify/dist/ReactToastify.css';
import TestExecutionPanel from './components/TestExecutionPanel';
import { extractTaskAssignment } from './utils/anthropic';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[App Debug] ${message}`, data || '');
}

function App() {
  const [llmConfig, setLlmConfig] = useState<{ provider: string; apiKey: string } | null>(null);
  const [output, setOutput] = useState<string>('');
  const [initializedFiles, setInitializedFiles] = useState(false);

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
    approveEdit,
    rejectEdit,
    commentOnEdit,
    pushEditToBranch,
    createSnapshot,
    simulateAIContribution,
    updateFileContent,
    addFile,
  } = useCollaboration();

  // Track if repo is ready, agent branch is ready, and git is ready
  const [repoOwner, setRepoOwner] = useState('');
  const [githubToken, setGithubToken] = useState('');
  const [currentBranch, setCurrentBranch] = useState('main');
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [selectedAgentForVC, setSelectedAgentForVC] = useState<string | null>(null);

  // Initialize files on mount if no files exist
  useEffect(() => {
    const initializeFiles = async () => {
      if (!initializedFiles && files.length === 0) {
        debugLog('Initializing with starter files...');
        const initialFiles = getInitialCode();
        
        for (const [path, content] of Object.entries(initialFiles)) {
          debugLog(`Creating file: ${path}`);
          const fileName = path.split('/').pop() || path;
          await addFile({
            name: fileName,
            path: `/repo/${path}`,
            content,
            language: path.endsWith('.js') ? 'javascript' : path.endsWith('.md') ? 'markdown' : 'plaintext'
          });
          debugLog(`Created file: ${path}`);
        }
        
        debugLog('Files initialized:', initialFiles);
        setInitializedFiles(true);

        // Set app.js as the active file after a short delay
        setTimeout(() => {
          const appPath = '/repo/app.js';
          setActiveFileId(appPath);
          debugLog('Set app.js as active file');
        }, 100);
      }
    };

    initializeFiles().catch(err => {
      console.error('Error initializing files:', err);
    });
  }, [files.length, initializedFiles, addFile, setActiveFileId]);

  // Handler for opening version control for a specific agent
  const handleOpenVersionControl = (agentId: string) => {
    debugLog('Opening version control for agent:', agentId);
    setSelectedAgentForVC(agentId);
    setShowCommitModal(true);
  };

  // Handler for commit completed
  const handleCommitCompleted = () => {
    debugLog('Commit completed, keeping modal open for additional operations');
  };

  // Handler for when GitHubRepoInitPanel completes
  const handleRepoReady = (repo: string, owner: string, token: string) => {
    debugLog('Repository ready callback triggered', { repo, owner });
    setRepoName(repo);
    setRepoOwner(owner);
    setGithubToken(token);
    setCurrentBranch('Orchestrator');
    setRepoUrl(`https://github.com/${owner}/${repo}.git`);
    setShowCommitModal(true);
  };

  // FIXED: Improved message handling without duplicate task creation
  const handleSendMessage = async (content: string) => {
    console.log('[App] User message received:', content);
    addMessage({
      agentId: 'user',
      content,
      type: 'message',
    });

    // Trigger Orchestrator to analyze and create tasks automatically
    try {
      // Show orchestrator thinking
      addMessage({
        agentId: 'orchestrator',
        content: 'Analyzing your request and creating appropriate tasks...',
        type: 'message',
      });

      // Use the existing extractTaskAssignment function to analyze the request
      const taskAnalysis = await extractTaskAssignment({
        message: content,
        config: llmConfig
      });

      if (taskAnalysis && taskAnalysis.assignedTo) {
        const needsFileCreation = content.toLowerCase().includes('create') || 
                                content.toLowerCase().includes('new') ||
                                content.toLowerCase().includes('add') ||
                                content.toLowerCase().includes('build');

        if (needsFileCreation && taskAnalysis.suggestedFileName) {
          // Create file creation task first with suggested filename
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

        // Create the main task
        await createTask({
          title: taskAnalysis.title,
          description: taskAnalysis.description,
          assignedTo: taskAnalysis.assignedTo,
          priority: 'medium',
          status: 'pending',
        });

        if (needsFileCreation && taskAnalysis.suggestedFileName) {
          addMessage({
            agentId: 'orchestrator',
            content: `I've created two tasks: 1) Create file "${taskAnalysis.suggestedFileName}" (Architect) and 2) Implementation (${agents.find(a => a.id === taskAnalysis.assignedTo)?.name}). Run the file creation task first, then the implementation task.`,
            type: 'task-assignment',
          });
        } else {
          addMessage({
            agentId: 'orchestrator',
            content: `Task created and assigned to ${agents.find(a => a.id === taskAnalysis.assignedTo)?.name}. Click the play button next to the task to start implementation.`,
            type: 'task-assignment',
          });
        }
      } else {
        // If no specific task was identified, provide helpful guidance
        addMessage({
          agentId: 'orchestrator',
          content: 'I can help you create tasks for the development team. Try requests like "create a login form", "add error handling", "improve the UI", or "generate tests for this file".',
          type: 'message',
        });
      }
    } catch (error) {
      console.error('Error in orchestrator task analysis:', error);
      addMessage({
        agentId: 'orchestrator',
        content: 'I encountered an issue analyzing your request. Please try rephrasing or create a task manually using the Agent Panel.',
        type: 'message',
      });
    }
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

  if (!llmConfig) {
    debugLog('No LLM config found, showing API key modal');
    return <ApiKeyModal onSave={(provider, apiKey) => setLlmConfig({ provider, apiKey })} />;
  }

  // Always show main UI after repo is set up
  if (!githubToken || !repoOwner) {
    debugLog('No GitHub config found, showing repo init panel');
    return <GitHubRepoInitPanel onReady={handleRepoReady} />;
  }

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
            edits={edits}
            agents={agents}
            onApproveEdit={approveEdit}
            onRejectEdit={rejectEdit}
            onCommentOnEdit={commentOnEdit}
            onPushEditToBranch={pushEditToBranch}
            output={output}
            setOutput={setOutput}
            onRunCode={() => {}}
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
        <div className="w-96 border-l border-gray-200 flex flex-col max-h-full">
          <TestPanel
            currentFile={activeFileId ? files.find(f => f.id === activeFileId)?.path : undefined}
            fileContent={activeFileId ? files.find(f => f.id === activeFileId)?.content : undefined}
            onTriggerTesterAgent={(taskDescription, sourceFilePath, sourceContent) => {
              debugLog('TestPanel triggered tester agent:', { taskDescription, sourceFilePath, hasContent: !!sourceContent });
              
              // Create a task for the tester and auto-start it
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
                  targetFileName: sourceFilePath ? sourceFilePath.split('/').pop()?.replace(/\.(js|jsx|ts|tsx)$/, '.test.$1') : undefined
                }
              };
              
              debugLog('Creating test generation task with metadata:', taskWithContext);
              
              // FIXED: Create task first, then manually trigger with context
              createTask(taskWithContext).then(() => {
                // Find the created task and trigger it with explicit context
                const createdTask = tasks.find(t => t.title === 'Generate Unit Tests' && t.status === 'pending');
                if (createdTask) {
                  debugLog('Manually triggering test generation with context:', {
                    taskId: createdTask.id,
                    sourceFilePath,
                    hasSourceContent: !!sourceContent
                  });
                  
                  // Call simulateAIContribution with explicit context
                  simulateAIContribution('tester', taskDescription, createdTask.id, {
                    sourceFilePath,
                    sourceContent
                  });
                }
              });
            }}
          />
          <div className="flex-1 min-h-0 max-h-96">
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
        </div>

        {/* Right Panel - Agents */}
        <div className="w-80">
          <AgentPanel
            agents={agents}
            tasks={tasks}
            onCreateTask={createTask}
            onSimulateContribution={simulateAIContribution}
            isCollaborating={isCollaborating}
            onOpenVersionControl={handleOpenVersionControl}
          />
        </div>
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