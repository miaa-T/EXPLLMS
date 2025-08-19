import React, { useState, useMemo } from 'react';
import { Editor } from '@monaco-editor/react';
import {
  X,
  Check,
  AlertTriangle,
  AlertCircle,
  FileText,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Eye,
  Code,
  Shield,
  Target,
  Zap,
  Info,
  ExternalLink,
  Copy,
  Download,
  GitBranch
} from 'lucide-react';
import { 
  FileCreationSuggestion,
  CreationAnalysis,
  ConflictCheck,
  DependencyCheck,
  CodeQualityCheck,
  PreviewNode,
  ContentPreview,
  IntegrationPoint,
  NamingConvention,
  LintIssue,
  SecurityIssue
} from '../types/creation';
import { AIAgent } from '../types';
import { TodoListPanel } from './TodoListPanel';

interface CreationPreviewModalProps {
  suggestion: FileCreationSuggestion;
  agent: AIAgent;
  onApprove: () => void;
  onReject: () => void;
  onComment: (comment: string) => void;
  onRequestChanges: (changes: string) => void;
  onClose: () => void;
  isProcessing?: boolean;
}

type TabType = 'overview' | 'preview' | 'analysis' | 'impact' | 'security' | 'todo';

export const CreationPreviewModal: React.FC<CreationPreviewModalProps> = ({
  suggestion,
  agent,
  onApprove,
  onReject,
  onComment,
  onRequestChanges,
  onClose,
  isProcessing = false,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [requestedChanges, setRequestedChanges] = useState('');
  const [showCommentInput, setShowCommentInput] = useState(false);
  const [showRequestChanges, setShowRequestChanges] = useState(false);
  const [executingItemId, setExecutingItemId] = useState<string | null>(null);
  const [isExecutingTodo, setIsExecutingTodo] = useState(false);

  // Analysis summary for overview
  const analysisSummary = useMemo(() => {
    const { analysis } = suggestion;
    
    const errorCount = analysis.conflicts.filter(c => c.severity === 'error').length +
                      analysis.dependencies.filter(d => d.severity === 'error').length;
    
    const warningCount = analysis.conflicts.filter(c => c.severity === 'warning').length +
                        analysis.dependencies.filter(d => d.severity === 'warning').length +
                        analysis.warnings.length;
    
    const hasSecurityIssues = analysis.codeQuality?.securityIssues?.length ?? 0 > 0;
    const complexityLevel = analysis.codeQuality?.complexity || 0;
    
    return {
      errorCount,
      warningCount,
      hasSecurityIssues,
      complexityLevel,
      canProceed: errorCount === 0 && analysis.naming.isValid,
      overallRisk: errorCount > 0 ? 'high' : warningCount > 3 ? 'medium' : 'low'
    };
  }, [suggestion.analysis]);

  // Get selected file content for preview
  const selectedFileContent = useMemo(() => {
    if (!selectedFile) return null;
    return suggestion.preview.contentPreview.find(p => p.filePath === selectedFile);
  }, [selectedFile, suggestion.preview.contentPreview]);

  // Toggle node expansion in file tree
  const toggleNode = (path: string) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedNodes(newExpanded);
  };

  // Render file tree recursively
  const renderFileTree = (nodes: PreviewNode[], depth = 0) => {
    return nodes.map(node => {
      const isExpanded = expandedNodes.has(node.path);
      const hasChildren = node.children && node.children.length > 0;
      const isSelected = selectedFile === node.path;

      return (
        <div key={node.path}>
          <div
            className={`flex items-center py-1 px-2 hover:bg-gray-100 cursor-pointer ${
              isSelected ? 'bg-blue-100 border-r-2 border-blue-500' : ''
            } ${node.isNew ? 'bg-green-50' : node.isModified ? 'bg-yellow-50' : ''}`}
            style={{ paddingLeft: `${depth * 16 + 8}px` }}
            onClick={() => {
              if (node.type === 'file') {
                setSelectedFile(node.path);
              } else if (hasChildren) {
                toggleNode(node.path);
              }
            }}
          >
            {hasChildren && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleNode(node.path);
                }}
                className="mr-1 p-0.5 hover:bg-gray-200 rounded"
              >
                {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              </button>
            )}
            
            <span className="mr-2 text-blue-600">
              {node.type === 'directory' ? (
                isExpanded ? <FolderOpen size={14} /> : <Folder size={14} />
              ) : (
                <FileText size={14} />
              )}
            </span>
            
            <span className="flex-1 text-sm truncate">{node.name}</span>
            
            {node.isNew && (
              <span className="ml-2 px-1 py-0.5 bg-green-600 text-white text-xs rounded">NEW</span>
            )}
            
            {node.isModified && (
              <span className="ml-2 px-1 py-0.5 bg-yellow-600 text-white text-xs rounded">MOD</span>
            )}
          </div>

          {hasChildren && isExpanded && node.children && (
            <div>
              {renderFileTree(node.children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  // Render severity badge
  const renderSeverityBadge = (severity: 'error' | 'warning' | 'info' | 'high' | 'medium' | 'low') => {
    const config = {
      error: { bg: 'bg-red-100', text: 'text-red-800', icon: AlertCircle },
      warning: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: AlertTriangle },
      info: { bg: 'bg-blue-100', text: 'text-blue-800', icon: Info },
      high: { bg: 'bg-red-100', text: 'text-red-800', icon: AlertCircle },
      medium: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: AlertTriangle },
      low: { bg: 'bg-green-100', text: 'text-green-800', icon: Check },
    };

    const { bg, text, icon: Icon } = config[severity] || config.info;
    
    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs ${bg} ${text}`}>
        <Icon size={12} className="mr-1" />
        {severity.toUpperCase()}
      </span>
    );
  };

  // Render overview tab
  const renderOverviewTab = () => (
    <div className="space-y-6">
      {/* Summary Card */}
      <div className="bg-gray-50 rounded-lg p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Creation Summary</h3>
          <div className="flex items-center space-x-2">
            {renderSeverityBadge(analysisSummary.overallRisk as any)}
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {suggestion.preview.totalFiles}
            </div>
            <div className="text-sm text-gray-600">Files</div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {suggestion.preview.totalDirectories}
            </div>
            <div className="text-sm text-gray-600">Folders</div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {Math.round(suggestion.preview.estimatedSize / 1024)}KB
            </div>
            <div className="text-sm text-gray-600">Est. Size</div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-orange-600">
              {analysisSummary.complexityLevel}
            </div>
            <div className="text-sm text-gray-600">Complexity</div>
          </div>
        </div>

        <div className="flex items-center space-x-4 text-sm">
          {analysisSummary.errorCount > 0 && (
            <span className="flex items-center text-red-600">
              <AlertCircle size={14} className="mr-1" />
              {analysisSummary.errorCount} errors
            </span>
          )}
          
          {analysisSummary.warningCount > 0 && (
            <span className="flex items-center text-yellow-600">
              <AlertTriangle size={14} className="mr-1" />
              {analysisSummary.warningCount} warnings
            </span>
          )}
          
          {analysisSummary.hasSecurityIssues && (
            <span className="flex items-center text-red-600">
              <Shield size={14} className="mr-1" />
              Security issues found
            </span>
          )}
        </div>
      </div>

      {/* Agent Information */}
      <div className="flex items-center space-x-4 p-4 bg-white border rounded-lg">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold"
          style={{ backgroundColor: agent.color }}
        >
          {agent.name.charAt(0)}
        </div>
        <div className="flex-1">
          <h4 className="font-semibold">{agent.name}</h4>
          <p className="text-sm text-gray-600 capitalize">{agent.role}</p>
          <p className="text-sm text-gray-700 mt-1">{suggestion.reason}</p>
        </div>
        <div className="text-right text-sm text-gray-500">
          {suggestion.timestamp.toLocaleString()}
        </div>
      </div>

      {/* Quick Actions */}
      {analysisSummary.canProceed ? (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center mb-2">
            <Check className="text-green-600 mr-2" size={16} />
            <span className="font-medium text-green-800">Ready to proceed</span>
          </div>
          <p className="text-sm text-green-700">
            All validation checks passed. This {suggestion.type} can be safely created.
          </p>
        </div>
      ) : (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center mb-2">
            <AlertCircle className="text-red-600 mr-2" size={16} />
            <span className="font-medium text-red-800">Issues found</span>
          </div>
          <p className="text-sm text-red-700">
            Please resolve the identified issues before proceeding with creation.
          </p>
        </div>
      )}

      {/* Recommendations */}
      {suggestion.analysis.recommendations.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-medium">Recommendations:</h4>
          <ul className="space-y-2">
            {suggestion.analysis.recommendations.map((rec, index) => (
              <li key={index} className="flex items-start space-x-2 text-sm">
                <Target size={14} className="text-blue-500 mt-0.5 flex-shrink-0" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );

  // Render preview tab
  const renderPreviewTab = () => (
    <div className="flex h-96">
      {/* File Tree */}
      <div className="w-1/3 border-r border-gray-200 overflow-y-auto">
        <div className="p-3 border-b border-gray-200 bg-gray-50">
          <h4 className="font-medium">File Structure</h4>
        </div>
        <div className="p-2">
          {renderFileTree(suggestion.preview.fileTree)}
        </div>
      </div>

      {/* File Content */}
      <div className="flex-1 flex flex-col">
        {selectedFileContent ? (
          <>
            <div className="p-3 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">{selectedFileContent.filePath.split('/').pop()}</h4>
                <div className="flex items-center space-x-2 text-sm text-gray-500">
                  <span>{selectedFileContent.lineCount} lines</span>
                  <span>•</span>
                  <span>{Math.round(selectedFileContent.characterCount / 1024)}KB</span>
                </div>
              </div>
            </div>
            <div className="flex-1">
              <Editor
                language={selectedFileContent.language}
                value={selectedFileContent.content}
                theme="vs-dark"
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  fontSize: 12,
                  lineNumbers: 'on',
                  folding: true,
                }}
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Eye size={48} className="mx-auto mb-4 opacity-50" />
              <p>Select a file to preview its content</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // Render analysis tab
  const renderAnalysisTab = () => (
    <div className="space-y-6">
      {/* Conflicts */}
      {suggestion.analysis.conflicts.length > 0 && (
        <div>
          <h4 className="font-medium mb-3">Conflicts</h4>
          <div className="space-y-2">
            {suggestion.analysis.conflicts.map((conflict, index) => (
              <div key={index} className="p-3 border rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    {renderSeverityBadge(conflict.severity)}
                    <span className="font-medium">{conflict.type.replace('_', ' ')}</span>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-2">{conflict.message}</p>
                {conflict.resolution && (
                  <p className="text-sm text-blue-600">
                    <strong>Resolution:</strong> {conflict.resolution}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dependencies */}
      {suggestion.analysis.dependencies.length > 0 && (
        <div>
          <h4 className="font-medium mb-3">Dependencies</h4>
          <div className="space-y-2">
            {suggestion.analysis.dependencies.map((dep, index) => (
              <div key={index} className="p-3 border rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    {renderSeverityBadge(dep.severity)}
                    <span className="font-medium">{dep.dependencyName}</span>
                  </div>
                </div>
                <p className="text-sm text-gray-700">{dep.message}</p>
                {dep.suggested && (
                  <p className="text-sm text-green-600 mt-1">
                    <strong>Suggestion:</strong> {dep.suggested}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Naming Validation */}
      <div>
        <h4 className="font-medium mb-3">Naming Convention</h4>
        <div className="space-y-2">
          {suggestion.analysis.naming.conventions.map((convention, index) => (
            <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-2">
                <span className="text-sm">{convention.rule}</span>
              </div>
              <div className="flex items-center space-x-2">
                {renderSeverityBadge(convention.severity)}
                {convention.matches ? (
                  <Check size={16} className="text-green-600" />
                ) : (
                  <X size={16} className="text-red-600" />
                )}
              </div>
            </div>
          ))}
        </div>
        
        {suggestion.analysis.naming.suggestions.length > 0 && (
          <div className="mt-3 p-3 bg-blue-50 rounded-lg">
            <p className="text-sm font-medium text-blue-800 mb-2">Alternative names:</p>
            <div className="flex flex-wrap gap-2">
              {suggestion.analysis.naming.suggestions.map((suggestion, index) => (
                <span key={index} className="px-2 py-1 bg-blue-200 text-blue-800 rounded text-sm">
                  {suggestion}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Code Quality */}
      {suggestion.analysis.codeQuality && (
        <div>
          <h4 className="font-medium mb-3">Code Quality</h4>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="p-3 border rounded-lg">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium">Syntax</span>
                {suggestion.analysis.codeQuality.syntaxValid ? (
                  <Check size={16} className="text-green-600" />
                ) : (
                  <X size={16} className="text-red-600" />
                )}
              </div>
              <p className="text-xs text-gray-600">
                {suggestion.analysis.codeQuality.syntaxValid ? 'Valid' : 'Invalid syntax detected'}
              </p>
            </div>
            
            <div className="p-3 border rounded-lg">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium">Maintainability</span>
                <span className={`text-xs px-2 py-1 rounded ${
                  suggestion.analysis.codeQuality.maintainability === 'excellent' ? 'bg-green-100 text-green-800' :
                  suggestion.analysis.codeQuality.maintainability === 'good' ? 'bg-blue-100 text-blue-800' :
                  suggestion.analysis.codeQuality.maintainability === 'fair' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {suggestion.analysis.codeQuality.maintainability}
                </span>
              </div>
              <p className="text-xs text-gray-600">
                Complexity: {suggestion.analysis.codeQuality.complexity}
              </p>
            </div>
          </div>
          
          {suggestion.analysis.codeQuality.lintIssues.length > 0 && (
            <div className="mb-4">
              <h5 className="font-medium mb-2">Lint Issues</h5>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {suggestion.analysis.codeQuality.lintIssues.map((issue, index) => (
                  <div key={index} className="flex items-start space-x-2 text-sm p-2 bg-gray-50 rounded">
                    {renderSeverityBadge(issue.severity)}
                    <div className="flex-1">
                      <span className="font-medium">Line {issue.line}:</span> {issue.message}
                      <span className="text-gray-500 ml-2">({issue.rule})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Render impact tab
  const renderImpactTab = () => (
    <div className="space-y-6">
      {/* Project Impact Overview */}
      <div className="grid grid-cols-3 gap-4">
        <div className="text-center p-4 border rounded-lg">
          <Zap className={`w-8 h-8 mx-auto mb-2 ${
            suggestion.analysis.projectImpact.performanceImpact === 'positive' ? 'text-green-600' :
            suggestion.analysis.projectImpact.performanceImpact === 'negative' ? 'text-red-600' :
            'text-gray-600'
          }`} />
          <div className="text-sm font-medium">Performance</div>
          <div className="text-xs text-gray-600 capitalize">
            {suggestion.analysis.projectImpact.performanceImpact}
          </div>
        </div>
        
        <div className="text-center p-4 border rounded-lg">
          <div className="text-2xl font-bold text-blue-600 mb-1">
            {Math.round(suggestion.analysis.projectImpact.bundleSizeImpact / 1024)}KB
          </div>
          <div className="text-sm font-medium">Bundle Size</div>
          <div className="text-xs text-gray-600">Impact</div>
        </div>
        
        <div className="text-center p-4 border rounded-lg">
          <div className="text-2xl font-bold text-purple-600 mb-1">
            {suggestion.analysis.projectImpact.buildTimeImpact}ms
          </div>
          <div className="text-sm font-medium">Build Time</div>
          <div className="text-xs text-gray-600">Impact</div>
        </div>
      </div>

      {/* Integration Points */}
      {suggestion.preview.integrationPoints.length > 0 && (
        <div>
          <h4 className="font-medium mb-3">Integration Points</h4>
          <div className="space-y-2">
            {suggestion.preview.integrationPoints.map((point, index) => (
              <div key={index} className="p-3 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium capitalize">{point.type}</span>
                  {renderSeverityBadge(point.impact)}
                </div>
                <p className="text-sm text-gray-700">{point.description}</p>
                <div className="mt-2 flex items-center text-xs text-gray-500">
                  <span>{point.sourceFile}</span>
                  <ChevronRight size={12} className="mx-2" />
                  <span>{point.targetFile}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Affected Files */}
      {suggestion.analysis.projectImpact.affectedFiles.length > 0 && (
        <div>
          <h4 className="font-medium mb-3">Affected Files</h4>
          <div className="space-y-1">
            {suggestion.analysis.projectImpact.affectedFiles.map((file, index) => (
              <div key={index} className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
                <FileText size={14} className="text-gray-500" />
                <span className="text-sm font-mono">{file}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // Render security tab
  const renderSecurityTab = () => {
    const securityIssues = suggestion.analysis.codeQuality?.securityIssues || [];
    
    return (
      <div className="space-y-6">
        {securityIssues.length > 0 ? (
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Shield className="text-red-600" size={20} />
              <h4 className="font-medium">Security Issues Found</h4>
            </div>
            
            <div className="space-y-3">
              {securityIssues.map((issue, index) => (
                <div key={index} className="p-4 border border-red-200 rounded-lg bg-red-50">
                  <div className="flex items-start justify-between mb-2">
                    <span className="font-medium text-red-800">{issue.type}</span>
                    {renderSeverityBadge(issue.severity)}
                  </div>
                  
                  <p className="text-sm text-red-700 mb-2">{issue.message}</p>
                  
                  {issue.line && (
                    <p className="text-xs text-red-600 mb-2">Line: {issue.line}</p>
                  )}
                  
                  <div className="bg-white p-3 rounded border-l-4 border-blue-400">
                    <p className="text-sm font-medium text-blue-800 mb-1">Recommendation:</p>
                    <p className="text-sm text-blue-700">{issue.recommendation}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <Shield className="w-16 h-16 mx-auto mb-4 text-green-600" />
            <h4 className="font-medium text-green-800 mb-2">No Security Issues Found</h4>
            <p className="text-sm text-green-600">
              The analysis didn't identify any security vulnerabilities in the proposed code.
            </p>
          </div>
        )}
      </div>
    );
  };

  // Todo item handlers
  const handleTodoItemToggle = (itemId: string) => {
    console.log('Todo item toggled:', itemId);
    // In a real implementation, this would update the todo item status
  };

  const handleTodoItemExecute = async (itemId: string) => {
    setIsExecutingTodo(true);
    setExecutingItemId(itemId);
    
    try {
      // Simulate execution
      await new Promise(resolve => setTimeout(resolve, 2000));
      console.log('Todo item executed:', itemId);
    } catch (error) {
      console.error('Failed to execute todo item:', error);
    } finally {
      setIsExecutingTodo(false);
      setExecutingItemId(null);
    }
  };

  const handleTodoItemSkip = (itemId: string) => {
    console.log('Todo item skipped:', itemId);
    // In a real implementation, this would mark the item as skipped
  };

  // Render todo tab
  const renderTodoTab = () => {
    if (!suggestion.todoList) {
      return (
        <div className="text-center py-8">
          <Target className="w-16 h-16 mx-auto mb-4 text-gray-400 opacity-50" />
          <h4 className="font-medium text-gray-600 mb-2">No Todo List Generated</h4>
          <p className="text-sm text-gray-500">
            A todo list wasn't generated for this creation suggestion.
          </p>
        </div>
      );
    }

    return (
      <TodoListPanel
        todoList={suggestion.todoList}
        onItemToggle={handleTodoItemToggle}
        onItemExecute={handleTodoItemExecute}
        onItemSkip={handleTodoItemSkip}
        isExecuting={isExecutingTodo}
        executingItemId={executingItemId}
        className="border-0 shadow-none"
      />
    );
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Eye },
    { id: 'preview', label: 'Preview', icon: Code },
    { id: 'analysis', label: 'Analysis', icon: Target },
    { id: 'impact', label: 'Impact', icon: Zap },
    { id: 'security', label: 'Security', icon: Shield },
    ...(suggestion.todoList ? [{ id: 'todo', label: 'Todo List', icon: Target }] : []),
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-5/6 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold">
              {suggestion.type === 'file' ? 'File' : 'Directory'} Creation Preview
            </h2>
            <p className="text-sm text-gray-600 mt-1">{suggestion.targetPath}/{suggestion.name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
            disabled={isProcessing}
          >
            <X size={24} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`flex items-center space-x-2 px-4 py-3 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-b-2 border-blue-500 text-blue-600'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'overview' && renderOverviewTab()}
          {activeTab === 'preview' && renderPreviewTab()}
          {activeTab === 'analysis' && renderAnalysisTab()}
          {activeTab === 'impact' && renderImpactTab()}
          {activeTab === 'security' && renderSecurityTab()}
          {activeTab === 'todo' && renderTodoTab()}
        </div>

        {/* Comment/Changes Input */}
        {(showCommentInput || showRequestChanges) && (
          <div className="border-t border-gray-200 p-4">
            <textarea
              value={showCommentInput ? comment : requestedChanges}
              onChange={(e) => showCommentInput ? setComment(e.target.value) : setRequestedChanges(e.target.value)}
              placeholder={showCommentInput ? "Add a comment..." : "Describe the changes needed..."}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
              rows={3}
              disabled={isProcessing}
            />
            <div className="flex justify-end space-x-2 mt-2">
              <button
                onClick={() => {
                  setShowCommentInput(false);
                  setShowRequestChanges(false);
                  setComment('');
                  setRequestedChanges('');
                }}
                className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
                disabled={isProcessing}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (showCommentInput) {
                    if (comment.trim()) {
                      onComment(comment.trim());
                      setComment('');
                      setShowCommentInput(false);
                    }
                  } else {
                    if (requestedChanges.trim()) {
                      onRequestChanges(requestedChanges.trim());
                      setRequestedChanges('');
                      setShowRequestChanges(false);
                    }
                  }
                }}
                disabled={isProcessing || (showCommentInput ? !comment.trim() : !requestedChanges.trim())}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded text-sm"
              >
                {showCommentInput ? 'Post Comment' : 'Request Changes'}
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="border-t border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {!analysisSummary.canProceed && (
                <div className="flex items-center text-red-600 text-sm">
                  <AlertCircle size={14} className="mr-1" />
                  <span>Issues must be resolved before approval</span>
                </div>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              {/* Secondary Actions */}
              <button
                onClick={() => setShowCommentInput(!showCommentInput)}
                disabled={isProcessing}
                className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg transition-colors"
              >
                <Info size={16} className="mr-2" />
                Comment
              </button>
              
              <button
                onClick={() => setShowRequestChanges(!showRequestChanges)}
                disabled={isProcessing}
                className="flex items-center px-4 py-2 text-orange-600 hover:text-orange-800 border border-orange-300 rounded-lg transition-colors"
              >
                <GitBranch size={16} className="mr-2" />
                Request Changes
              </button>
              
              {/* Primary Actions */}
              <button
                onClick={onReject}
                disabled={isProcessing}
                className="flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
              >
                <X size={16} className="mr-2" />
                {isProcessing ? 'Processing...' : 'Reject'}
              </button>
              
              <button
                onClick={onApprove}
                disabled={isProcessing || !analysisSummary.canProceed}
                className="flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
              >
                <Check size={16} className="mr-2" />
                {isProcessing ? 'Creating...' : `Create ${suggestion.type === 'file' ? 'File' : 'Directory'}`}
              </button>
            </div>
          </div>
          
          {/* Processing Status */}
          {isProcessing && (
            <div className="mt-4 flex items-center justify-center text-blue-600">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
              Processing your request...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
