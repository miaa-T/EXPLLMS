import React, { useRef, useEffect } from 'react';
import { Editor } from '@monaco-editor/react';
import { CodeFile, CodeEdit, AIAgent } from '../types';
import { Play, Save, Plus, X, MessageSquare, GitBranch, TestTube } from 'lucide-react';
import { EditApprovalModal } from './EditApprovalModal';
import { TestGenerator } from './TestGenerator';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[CodeEditor Debug] ${message}`, data || '');
}

interface CodeEditorProps {
  files: CodeFile[];
  activeFileId: string;
  onActiveFileChange: (fileId: string) => void;
  onContentChange: (fileId: string, content: string) => void;
  onAddFile: (file: Omit<CodeFile, 'id'>) => void;
  edits: CodeEdit[];
  agents: AIAgent[];
  output: string;
  setOutput: React.Dispatch<React.SetStateAction<string>>;
  onApproveEdit?: (editId: string) => void;
  onRejectEdit?: (editId: string) => void;
  onCommentOnEdit?: (editId: string, comment: string) => void;
  onPushEditToBranch?: (editId: string) => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  files,
  activeFileId,
  onActiveFileChange,
  onContentChange,
  onAddFile,
  edits,
  agents,
  output,
  setOutput,
  onApproveEdit,
  onRejectEdit,
  onCommentOnEdit,
  onPushEditToBranch,
}) => {
  const previewRef = useRef<HTMLIFrameElement>(null);
  const editorRef = useRef<any>(null);
  const [selectedEdit, setSelectedEdit] = React.useState<CodeEdit | null>(null);
  const [isProcessingEdit, setIsProcessingEdit] = React.useState(false);
  const activeFile = files.find(f => f.id === activeFileId);

  // Get pending edits for the active file
  const pendingEdits = edits.filter(e => e.fileId === activeFileId && e.status === 'pending');

  // Debug file navigation
  useEffect(() => {
    debugLog('CodeEditor state update:', {
      filesCount: files.length,
      activeFileId,
      activeFileName: activeFile?.name,
      filesList: files.map(f => ({ id: f.id, name: f.name }))
    });
  }, [files, activeFileId, activeFile]);

  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    debugLog('Monaco editor mounted');
    
    // Configure editor theme and options
    monaco.editor.defineTheme('collaboration-theme', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '6A9955' },
        { token: 'keyword', foreground: '569CD6' },
        { token: 'string', foreground: 'CE9178' },
      ],
      colors: {
        'editor.background': '#1E1E1E',
        'editor.foreground': '#D4D4D4',
        'editorLineNumber.foreground': '#858585',
        'editorCursor.foreground': '#AEAFAD',
        'editor.selectionBackground': '#FFC10730',
      },
    });
    
    monaco.editor.setTheme('collaboration-theme');
    debugLog('Monaco theme configured');
    
    // Add decorations for pending edits
    updateEditorDecorations();
  };

  // Update editor decorations for pending edits
  const updateEditorDecorations = React.useCallback(() => {
    if (!editorRef.current || !activeFile) return;
    
    const decorations = pendingEdits.map(edit => {
      const agent = agents.find(a => a.id === edit.agentId);
      return {
        range: new (window as any).monaco.Range(
          edit.changes.range.startLineNumber,
          edit.changes.range.startColumn,
          edit.changes.range.endLineNumber,
          edit.changes.range.endColumn
        ),
        options: {
          className: 'pending-edit-decoration',
          hoverMessage: { value: `**${agent?.name}**: ${edit.reason}` },
          minimap: { color: agent?.color || '#FFC107', position: 2 },
          overviewRuler: { color: agent?.color || '#FFC107', position: 2 },
          stickiness: 1,
          inlineClassName: 'pending-edit-inline',
        }
      };
    });
    
    editorRef.current.deltaDecorations([], decorations);
  }, [pendingEdits, agents, activeFile]);

  // Update decorations when edits change
  React.useEffect(() => {
    console.log('[CodeEditor] Edits changed, updating decorations:', {
      pendingEditsCount: pendingEdits.length,
      activeFileId,
      activeFileName: activeFile?.name
    });
    updateEditorDecorations();
  }, [updateEditorDecorations]);

  // Handle edit approval
  const handleApproveEdit = async (edit: CodeEdit) => {
    if (!onApproveEdit) return;
    setIsProcessingEdit(true);
    try {
      await onApproveEdit(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle edit rejection
  const handleRejectEdit = async (edit: CodeEdit) => {
    if (!onRejectEdit) return;
    setIsProcessingEdit(true);
    try {
      await onRejectEdit(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle test generation
  const handleTestGenerated = async (testCode: string, testFilePath: string) => {
    const newTestFile: Omit<CodeFile, 'id'> = {
      name: testFilePath.split('/').pop() || 'test.ts',
      path: testFilePath,
      content: testCode,
      language: 'typescript'
    };
    
    onAddFile(newTestFile);
    toast.success('Test file created successfully!');
      setIsProcessingEdit(false);
    }
  };

  // Handle edit comment
  const handleCommentOnEdit = async (edit: CodeEdit, comment: string) => {
    if (!onCommentOnEdit) return;
    setIsProcessingEdit(true);
    try {
      await onCommentOnEdit(edit.id, comment);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  // Handle push to branch
  const handlePushToBranch = async (edit: CodeEdit) => {
    if (!onPushEditToBranch) return;
    setIsProcessingEdit(true);
    try {
      await onPushEditToBranch(edit.id);
      setSelectedEdit(null);
    } finally {
      setIsProcessingEdit(false);
    }
  };

  const handleFileTabClick = (fileId: string) => {
    debugLog(`File tab clicked: ${fileId}`);
    const file = files.find(f => f.id === fileId);
    if (file) {
      debugLog(`Switching to file: ${file.name}`);
      onActiveFileChange(fileId);
    } else {
      debugLog(`File not found: ${fileId}`);
    }
  };

  const handleAddFile = () => {
    const fileName = prompt('Enter file name (e.g., component.jsx):');
    if (!fileName) return;
    debugLog(`Adding new file: ${fileName}`);

    const extension = fileName.split('.').pop() || 'txt';
    const languageMap: { [key: string]: string } = {
      js: 'javascript',
      jsx: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      py: 'python',
      css: 'css',
      html: 'html',
      json: 'json',
      md: 'markdown',
    };

    onAddFile({
      name: fileName,
      language: languageMap[extension] || 'javascript',
      content: `// New file: ${fileName}\n`,
      path: `src/${fileName}`,
    });
    debugLog(`File added: ${fileName}`);
  };

  const handleCloseFile = (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    debugLog(`Closing file: ${fileId}`);
    if (files.length <= 1) return; // Don't close the last file
    
    const fileIndex = files.findIndex(f => f.id === fileId);
    const remainingFiles = files.filter(f => f.id !== fileId);
    
    if (fileId === activeFileId) {
      const newActiveIndex = Math.min(fileIndex, remainingFiles.length - 1);
      onActiveFileChange(remainingFiles[newActiveIndex].id);
      debugLog(`Active file changed to: ${remainingFiles[newActiveIndex].name}`);
    }
  };

  const runCode = async () => {
    if (!activeFile) return;
    debugLog(`Running code for file: ${activeFile.name}`);
    const lang = activeFile.language;
    
    // JS/TS/JSX/TSX support
    if (["javascript", "typescript", "jsx", "tsx"].includes(lang)) {
      try {
        let code = activeFile.content;
        let isReact = /export\s+default\s+function|export\s+default\s+class|export\s+default\s+\w+|export\s*{\s*\w+\s+as\s+default\s*}/.test(code) && 
                     (/[<(]\s*\w+\s*[/>]/.test(code) || /from ['"]react['"]/.test(code) || /React\./.test(code) || /jsx|tsx/.test(lang));
        let isDOM = /document\.|window\.|createElement|appendChild|querySelector|innerHTML/.test(code);
        // If React code, transpile and render
        if (isReact) {
          setOutput('Transpiling and rendering React component...');
          
          // Check if libraries are loaded
          const Babel = (window as any).Babel;
          const ReactDOMServer = (window as any).ReactDOMServer;
          const React = (window as any).React;
          
          if (!Babel || !React) {
            setOutput('Required libraries not loaded. Please refresh the page.');
            return;
          }
          
          if (!ReactDOMServer) {
            setOutput('ReactDOMServer not loaded. Trying alternative approach...');
            setOutput('ReactDOMServer not available. Please refresh the page and try again.');
            return;
          }
          
          if (typeof ReactDOMServer.renderToString !== 'function') {
            setOutput('ReactDOMServer.renderToString is not a function. Please refresh the page.');
            return;
          }
          
          // Transpile JSX/TSX to JS
          let transpiled: string = '';
          try {
            transpiled = Babel.transform(code, {
              presets: ['react', 'typescript'],
              filename: activeFile.name,
            }).code;
          } catch (e: any) {
            setOutput('Babel transpile error: ' + (e && e.message ? e.message : String(e)));
            return;
          }
          
          // eslint-disable-next-line no-new-func
          let exports: any = {};
          let module: any = { exports };
          let require = (name: string) => {
            if (name === 'react') return React;
            if (name === 'react-dom/server') return ReactDOMServer;
            throw new Error('Unsupported import: ' + name);
          };
          
          try {
            // eslint-disable-next-line no-new-func
            const fn = new Function('exports', 'module', 'require', 'React', 'ReactDOMServer', transpiled);
            fn(exports, module, require, React, ReactDOMServer);
            
            // Get the component from exports
            let Comp = module.exports;
            if (Comp && typeof Comp === 'object' && Comp.default) {
              Comp = Comp.default;
            }
            
            // Validate that we have a valid React component
            if (typeof Comp === 'function') {
              // Try to create and render the component
              const element = React.createElement(Comp);
              const rendered = ReactDOMServer.renderToString(element);
              setOutput(rendered);
            } else if (React.isValidElement(Comp)) {
              // If it's already a React element
              const rendered = ReactDOMServer.renderToString(Comp);
              setOutput(rendered);
            } else {
              setOutput('This appears to be regular JavaScript, not a React component. Running as vanilla JS instead...');
              // Fall through to regular JS execution
              isReact = false;
            }
          } catch (err: any) {
            setOutput('React render error: ' + (err && err.message ? err.message : String(err)));
            return;
          }
          
          // Clear preview for React if successful
          if (previewRef.current && !output.includes('error')) previewRef.current.srcdoc = '';
          return;
        }
        
        // If not React or React failed, continue with regular JS execution
        if (!isReact) {
        // If DOM-manipulating code, run in iframe preview
          if (isDOM && previewRef.current) {
            setOutput('Running DOM code in preview...');
            // Prepare the code for execution in the iframe
            const html = `<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#18181b;color:#fafafa;margin:0;padding:1rem;}</style></head><body><script>${code.replace(/<\//g, '<\/')}</script></body></html>`;
            previewRef.current.srcdoc = html;
            debugLog('Code executed in preview iframe');
            return;
          }
          // Otherwise, plain JS/TS
          let outputBuffer = '';
          const originalLog = console.log;
          console.log = (...args) => {
            outputBuffer += args.map(String).join(' ') + '\n';
            originalLog(...args);
          };
          // eslint-disable-next-line no-eval
          eval(code);
          setOutput(outputBuffer || 'Code executed successfully. No console output.');
          if (previewRef.current) previewRef.current.srcdoc = '';
          console.log = originalLog;
          debugLog('JavaScript code executed successfully');
        }
      } catch (err) {
        debugLog('Code execution error:', err);
        setOutput('Error: ' + (err && (err as any).message ? (err as any).message : String(err)));
        if (previewRef.current) previewRef.current.srcdoc = '';
      }
    } else {
      setOutput('Only JavaScript/TypeScript/JSX/TSX files can be executed in this environment.');
      if (previewRef.current) previewRef.current.srcdoc = '';
    }
  };

  // Ensure the Monaco theme is always set after mount (fixes white background bug)
  useEffect(() => {
    let interval: any;
    function setTheme() {
      try {
        // @ts-ignore
        const monaco = window.monaco || (window as any).monaco;
        if (monaco && monaco.editor) {
          monaco.editor.setTheme('collaboration-theme');
        }
      } catch (e) {}
    }
    setTheme();
    // Re-apply theme every 300ms for 5 seconds to fight race conditions and async loads
    let count = 0;
    interval = setInterval(() => {
      setTheme();
      count++;
      if (count > 16) clearInterval(interval); // ~5 seconds
    }, 300);
    return () => clearInterval(interval);
  }, [activeFileId]);

  // Show loading state if no files
  if (files.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="text-lg mb-2">No files loaded</div>
          <div className="text-sm text-gray-400">
            Files should load automatically. If this persists, try refreshing the page.
          </div>
        </div>
      </div>
    );
  }

  // Show message if no active file
  if (!activeFile) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="text-lg mb-2">No file selected</div>
          <div className="text-sm text-gray-400 mb-4">Click on a file tab to open it</div>
          <div className="text-xs text-gray-500">
            Available files: {files.map(f => f.name).join(', ')}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-h-screen overflow-y-auto bg-gray-900">
      {/* Pending Edits Bar */}
      {pendingEdits.length > 0 && (
        <div className="bg-yellow-600 text-white px-4 py-2 text-sm flex items-center justify-between z-10">
          <div className="flex items-center space-x-2">
            <span className="font-medium">{pendingEdits.length} pending edit{pendingEdits.length !== 1 ? 's' : ''}</span>
            <span>•</span>
            <span>Click on agent buttons to review changes</span>
          </div>
          <div className="flex items-center space-x-2">
            {pendingEdits.map((edit, index) => {
              const agent = agents.find(a => a.id === edit.agentId);
              return (
                <button
                  key={edit.id}
                  onClick={() => {
                    console.log('[CodeEditor] Edit review button clicked:', edit.id);
                    setSelectedEdit(edit);
                  }}
                  className="flex items-center space-x-1 px-2 py-1 bg-yellow-700 hover:bg-yellow-800 rounded text-xs transition-colors"
                  title={`Review ${agent?.name}'s suggestion: ${edit.reason}`}
                >
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: agent?.color }}
                  />
                  <span>{agent?.name}</span>
                  <MessageSquare size={12} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Approval Modal */}
      {selectedEdit && (
        <EditApprovalModal
          edit={selectedEdit}
          agent={agents.find(a => a.id === selectedEdit.agentId)!}
          onApprove={() => handleApproveEdit(selectedEdit)}
          onReject={() => handleRejectEdit(selectedEdit)}
          onComment={(comment) => handleCommentOnEdit(selectedEdit, comment)}
          onPushToBranch={() => handlePushToBranch(selectedEdit)}
          onClose={() => setSelectedEdit(null)}
          isProcessing={isProcessingEdit}
        />
      )}

      {/* File Tabs */}
      <div className="flex items-center bg-gray-800 border-b border-gray-700">
        <div className="flex-1 flex items-center overflow-x-auto">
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
        
        <div className="flex items-center px-4 space-x-2">
          <button
            onClick={handleAddFile}
            className="p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors"
            title="Add File"
          >
            <Plus size={16} />
          </button>
          <button
            onClick={runCode}
            className="flex items-center px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm transition-colors"
          >
            <Play size={14} className="mr-1" />
            Run
          </button>
          <button className="p-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded transition-colors">
            <Save size={16} />
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 relative overflow-y-auto">
        <Editor
          key={activeFile.id}
          language={activeFile.language}
          value={activeFile.content}
          onChange={value => {
            debugLog(`Content changed for file: ${activeFile.name}`);
            onContentChange(activeFile.id, value || '');
          }}
          onMount={handleEditorDidMount}
          theme="collaboration-theme"
          options={{
            fontSize: 16,
            minimap: { enabled: false },
            fontFamily: 'Fira Mono, monospace',
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            smoothScrolling: true,
            lineNumbers: 'on',
          }}
        />
        {/* Output/Terminal Panel */}
        <div className="bg-gray-900 text-green-400 font-mono text-sm p-3 border-t border-gray-700 h-32 overflow-y-auto">
          <div className="font-bold text-green-300 mb-1">Output:</div>
          <pre className="whitespace-pre-wrap">{output}</pre>
        </div>
        {/* Preview Panel */}
        <div className="bg-gray-900 border-t border-gray-700 h-48 overflow-y-auto">
          <div className="font-bold text-blue-300 mb-1 p-2">Preview:</div>
          <iframe
            ref={previewRef}
            title="Live Preview"
            className="w-full h-40 bg-white rounded"
            sandbox="allow-scripts allow-same-origin"
            style={{ border: 'none' }}
          />
        </div>

        {/* Test Generator Panel */}
        <div className="border-t border-gray-700">
          <TestGenerator
            currentFile={activeFile?.path}
            fileContent={activeFile?.content}
            onTestGenerated={handleTestGenerated}
          />
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-gray-800 px-4 py-2 text-sm text-gray-300 border-t border-gray-700 flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <span>Lines: {activeFile.content.split('\n').length}</span>
          <span>Language: {activeFile.language}</span>
          <span>File: {activeFile.name}</span>
        </div>
        <div className="flex items-center space-x-2">
          {pendingEdits.length > 0 && (
            <span className="text-yellow-400">
              {pendingEdits.length} pending changes
            </span>
          )}
        </div>
      </div>

      {/* Custom CSS for pending edit styling */}
      <style>{`
        .pending-edit-decoration {
          background-color: rgba(255, 193, 7, 0.2) !important;
          border: 1px solid rgba(255, 193, 7, 0.5) !important;
          border-radius: 3px;
        }
        .pending-edit-inline {
          background-color: rgba(255, 193, 7, 0.15) !important;
          border-bottom: 2px solid #FFC107 !important;
        }
      `}</style>
    </div>
  );
};