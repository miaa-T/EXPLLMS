import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  Play,
  Pause,
  ChevronDown,
  ChevronRight,
  FileText,
  Code,
  Download,
  Settings,
  TestTube,
  BookOpen,
  User,
  Calendar
} from 'lucide-react';
import {
  CreationTodoList,
  CreationTodoItem
} from '../types/creation';

interface TodoListPanelProps {
  todoList: CreationTodoList;
  onItemToggle: (itemId: string) => void;
  onItemExecute: (itemId: string) => void;
  onItemSkip: (itemId: string) => void;
  onItemEdit?: (itemId: string, updates: Partial<CreationTodoItem>) => void;
  isExecuting?: boolean;
  executingItemId?: string | null;
  className?: string;
}

export const TodoListPanel: React.FC<TodoListPanelProps> = ({
  todoList,
  onItemToggle,
  onItemExecute,
  onItemSkip,
  onItemEdit,
  isExecuting = false,
  executingItemId = null,
  className = ''
}) => {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed' | 'high-priority'>('all');

  // Toggle item expansion
  const toggleItemExpansion = (itemId: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedItems(newExpanded);
  };

  // Filter items based on current filter
  const filteredItems = todoList.items.filter(item => {
    switch (filter) {
      case 'pending':
        return item.status === 'pending' || item.status === 'in_progress';
      case 'completed':
        return item.status === 'completed';
      case 'high-priority':
        return item.priority === 'high';
      default:
        return true;
    }
  });

  // Get icon for todo item type
  const getItemTypeIcon = (type: CreationTodoItem['type']) => {
    switch (type) {
      case 'file_creation':
        return <FileText size={16} className="text-blue-600" />;
      case 'code_generation':
        return <Code size={16} className="text-green-600" />;
      case 'dependency_install':
        return <Download size={16} className="text-orange-600" />;
      case 'configuration':
        return <Settings size={16} className="text-purple-600" />;
      case 'testing':
        return <TestTube size={16} className="text-red-600" />;
      case 'documentation':
        return <BookOpen size={16} className="text-gray-600" />;
      default:
        return <Circle size={16} className="text-gray-400" />;
    }
  };

  // Get priority badge
  const getPriorityBadge = (priority: CreationTodoItem['priority']) => {
    const config = {
      high: { bg: 'bg-red-100', text: 'text-red-800', label: 'HIGH' },
      medium: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'MED' },
      low: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'LOW' }
    };
    
    const { bg, text, label } = config[priority];
    
    return (
      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${bg} ${text}`}>
        {label}
      </span>
    );
  };

  // Get status icon
  const getStatusIcon = (item: CreationTodoItem) => {
    if (executingItemId === item.id) {
      return <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent" />;
    }
    
    switch (item.status) {
      case 'completed':
        return <CheckCircle2 size={18} className="text-green-600" />;
      case 'in_progress':
        return <Play size={18} className="text-blue-600" />;
      case 'skipped':
        return <Pause size={18} className="text-gray-400" />;
      default:
        return <Circle size={18} className="text-gray-400" />;
    }
  };

  // Check if item can be executed
  const canExecuteItem = (item: CreationTodoItem) => {
    if (item.status === 'completed' || item.status === 'skipped') return false;
    if (isExecuting && executingItemId !== item.id) return false;
    
    // Check dependencies
    if (item.dependencies) {
      const dependencyStatuses = item.dependencies.map(depId => 
        todoList.items.find(i => i.id === depId)?.status
      );
      return dependencyStatuses.every(status => status === 'completed');
    }
    
    return true;
  };

  // Check if item is blocked
  const isItemBlocked = (item: CreationTodoItem) => {
    if (item.dependencies) {
      const dependencyStatuses = item.dependencies.map(depId => 
        todoList.items.find(i => i.id === depId)?.status
      );
      return dependencyStatuses.some(status => status !== 'completed');
    }
    return false;
  };

  return (
    <div className={`bg-white rounded-lg border border-gray-200 ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-gray-900">
            {todoList.title}
          </h3>
          <div className="flex items-center space-x-2">
            {getPriorityBadge(todoList.priority)}
            <span className="text-sm text-gray-500">
              {todoList.estimatedTime} min
            </span>
          </div>
        </div>
        
        <p className="text-sm text-gray-600 mb-4">
          {todoList.description}
        </p>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
            <span>Progress</span>
            <span>{todoList.progress.completed} of {todoList.progress.total} completed</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${todoList.progress.percentage}%` }}
            />
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-2">
          {['all', 'pending', 'completed', 'high-priority'].map(filterType => (
            <button
              key={filterType}
              onClick={() => setFilter(filterType as any)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filter === filterType
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {filterType.replace('-', ' ').toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Todo Items */}
      <div className="p-4">
        <div className="space-y-3">
          {filteredItems.map(item => {
            const isExpanded = expandedItems.has(item.id);
            const isBlocked = isItemBlocked(item);
            const canExecute = canExecuteItem(item);
            const isCurrentlyExecuting = executingItemId === item.id;

            return (
              <div
                key={item.id}
                className={`border rounded-lg transition-all duration-200 ${
                  item.status === 'completed' ? 'border-green-200 bg-green-50' :
                  item.status === 'in_progress' || isCurrentlyExecuting ? 'border-blue-200 bg-blue-50' :
                  isBlocked ? 'border-gray-200 bg-gray-50' :
                  'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="p-3">
                  <div className="flex items-start space-x-3">
                    {/* Status Icon */}
                    <button
                      onClick={() => onItemToggle(item.id)}
                      disabled={isBlocked || isCurrentlyExecuting}
                      className="mt-1 disabled:cursor-not-allowed"
                    >
                      {getStatusIcon(item)}
                    </button>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          {getItemTypeIcon(item.type)}
                          <h4 className={`font-medium ${
                            item.status === 'completed' ? 'line-through text-gray-500' : 'text-gray-900'
                          }`}>
                            {item.title}
                          </h4>
                          {getPriorityBadge(item.priority)}
                        </div>

                        <div className="flex items-center space-x-2">
                          <span className="text-xs text-gray-500">
                            <Clock size={12} className="inline mr-1" />
                            {item.estimatedTime}min
                          </span>
                          
                          <button
                            onClick={() => toggleItemExpansion(item.id)}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </button>
                        </div>
                      </div>

                      <p className={`text-sm mt-1 ${
                        item.status === 'completed' ? 'text-gray-400' : 'text-gray-600'
                      }`}>
                        {item.description}
                      </p>

                      {/* Blocked indicator */}
                      {isBlocked && (
                        <div className="flex items-center mt-2 text-xs text-orange-600">
                          <AlertCircle size={12} className="mr-1" />
                          Blocked by dependencies
                        </div>
                      )}

                      {/* File info */}
                      {item.fileName && (
                        <div className="mt-2 text-xs text-gray-500">
                          <FileText size={12} className="inline mr-1" />
                          {item.fileName}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="mt-4 pl-9 space-y-3">
                      {/* File Details */}
                      {(item.filePath || item.fileLanguage) && (
                        <div className="bg-gray-50 rounded p-3">
                          <h5 className="font-medium text-sm text-gray-700 mb-2">File Details</h5>
                          {item.filePath && (
                            <div className="text-xs text-gray-600 mb-1">
                              <strong>Path:</strong> {item.filePath}
                            </div>
                          )}
                          {item.fileLanguage && (
                            <div className="text-xs text-gray-600">
                              <strong>Language:</strong> {item.fileLanguage}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Dependencies */}
                      {item.dependencies && item.dependencies.length > 0 && (
                        <div>
                          <h5 className="font-medium text-sm text-gray-700 mb-2">Dependencies</h5>
                          <div className="space-y-1">
                            {item.dependencies.map(depId => {
                              const depItem = todoList.items.find(i => i.id === depId);
                              return depItem ? (
                                <div key={depId} className="flex items-center text-xs text-gray-600">
                                  {depItem.status === 'completed' ? 
                                    <CheckCircle2 size={12} className="text-green-500 mr-2" /> :
                                    <Circle size={12} className="text-gray-400 mr-2" />
                                  }
                                  {depItem.title}
                                </div>
                              ) : null;
                            })}
                          </div>
                        </div>
                      )}

                      {/* Validation Rules */}
                      {item.validationRules && item.validationRules.length > 0 && (
                        <div>
                          <h5 className="font-medium text-sm text-gray-700 mb-2">Validation</h5>
                          <div className="space-y-1">
                            {item.validationRules.map((rule, index) => (
                              <div key={index} className="text-xs text-gray-600">
                                <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                                  rule.isRequired ? 'bg-red-400' : 'bg-gray-400'
                                }`} />
                                {rule.description}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex items-center space-x-2 pt-2 border-t border-gray-200">
                        {item.status === 'pending' && canExecute && (
                          <button
                            onClick={() => onItemExecute(item.id)}
                            disabled={isExecuting && !isCurrentlyExecuting}
                            className="px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
                          >
                            {item.canAutoExecute ? 'Auto Execute' : 'Execute'}
                          </button>
                        )}
                        
                        {item.status === 'pending' && (
                          <button
                            onClick={() => onItemSkip(item.id)}
                            disabled={isExecuting}
                            className="px-3 py-1 bg-gray-200 text-gray-700 rounded text-xs hover:bg-gray-300 disabled:bg-gray-100 transition-colors"
                          >
                            Skip
                          </button>
                        )}

                        {item.executedAt && (
                          <div className="text-xs text-gray-500">
                            <Calendar size={12} className="inline mr-1" />
                            Executed: {item.executedAt.toLocaleString()}
                          </div>
                        )}

                        {item.executedBy && (
                          <div className="text-xs text-gray-500">
                            <User size={12} className="inline mr-1" />
                            By: {item.executedBy}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Circle size={48} className="mx-auto mb-4 opacity-50" />
              <p>No items match the current filter</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 rounded-b-lg">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <div>
            Created: {todoList.createdAt.toLocaleDateString()}
          </div>
          <div>
            Updated: {todoList.updatedAt.toLocaleDateString()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TodoListPanel;
