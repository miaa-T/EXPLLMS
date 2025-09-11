import * as React from 'react';
import { AIAgent, Task } from '../types';
import { User, Play, Clock, CheckCircle, AlertCircle, GitBranch } from 'lucide-react';

interface AgentPanelProps {
  agents: AIAgent[];
  tasks: Task[];
  onCreateTask: (task: Omit<Task, 'id' | 'createdAt'>) => void;
  onSimulateContribution: (agentId: string, taskDescription: string, taskId?: string, explicitContext?: { sourceFilePath?: string; sourceContent?: string }) => void;
  isCollaborating: boolean;
  onOpenVersionControl?: (agentId: string) => void;
}

export const AgentPanel: React.FC<AgentPanelProps> = ({
  agents,
  tasks,
  onCreateTask,
  onSimulateContribution,
  isCollaborating,
  onOpenVersionControl,
}) => {
  const [showTaskForm, setShowTaskForm] = React.useState(false);
  const [taskForm, setTaskForm] = React.useState({
    title: '',
    description: '',
    assignedTo: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
  });

  const handleCreateTask = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (taskForm.title && taskForm.assignedTo) {
      onCreateTask({
        ...taskForm,
        status: 'pending',
      });
      setTaskForm({
        title: '',
        description: '',
        assignedTo: '',
        priority: 'medium',
      });
      setShowTaskForm(false);
    }
  };

  const getTaskStatusIcon = (status: Task['status']) => {
    switch (status) {
      case 'pending':
        return <Clock size={16} className="text-gray-500" />;
      case 'in-progress':
        return <Play size={16} className="text-blue-500" />;
      case 'completed':
        return <CheckCircle size={16} className="text-green-500" />;
      case 'blocked':
        return <AlertCircle size={16} className="text-red-500" />;
    }
  };

  const getPriorityColor = (priority: Task['priority']) => {
    switch (priority) {
      case 'low':
        return 'bg-gray-100 text-gray-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'high':
        return 'bg-red-100 text-red-800';
    }
  };

  return (
    <div className="bg-white border-l border-gray-200 w-80 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex-shrink-0">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">AI Agents</h3>
        
        {/* Agents List */}
        <div className="space-y-2">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="flex items-center justify-between p-3 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center space-x-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-medium"
                  style={{ backgroundColor: agent.color }}
                >
                  <User size={18} />
                </div>
                <div>
                  <div className="font-medium text-gray-900">{agent.name}</div>
                  <div className="text-sm text-gray-500 capitalize">{agent.role}</div>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                {agent.isActive && (
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                )}
                {onOpenVersionControl && (
                  <button
                    onClick={() => onOpenVersionControl(agent.id)}
                    disabled={isCollaborating}
                    className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50 transition-colors"
                    title="Version control"
                  >
                    <GitBranch size={16} />
                  </button>
                )}
                <button
                  onClick={() => onSimulateContribution(agent.id, 'Enhance and improve existing code based on role expertise')}
                  disabled={isCollaborating || agent.id === 'orchestrator'}
                  className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50 transition-colors"
                  title={`Request ${agent.role} improvements`}
                >
                  <Play size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tasks Section */}
      <div className="flex-1 p-4 overflow-y-auto min-h-0">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-medium text-gray-900">Active Tasks</h4>
          <button
            onClick={() => setShowTaskForm(!showTaskForm)}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
          >
            + Task
          </button>
        </div>

        {/* Task Form */}
        {showTaskForm && (
          <form onSubmit={handleCreateTask} className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Task title"
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                required
              />
              
              <textarea
                placeholder="Task description"
                value={taskForm.description}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                rows={2}
              />
              
              <div className="flex space-x-2">
                <select
                  value={taskForm.assignedTo}
                  onChange={(e) => setTaskForm({ ...taskForm, assignedTo: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  required
                >
                  <option value="">Assign to...</option>
                  {agents.filter(a => a.id !== 'orchestrator').map(agent => (
                    <option key={agent.id} value={agent.id}>{agent.name}</option>
                  ))}
                </select>
                
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Task['priority'] })}
                  className="px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              
              <div className="flex space-x-2">
                <button
                  type="submit"
                  className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setShowTaskForm(false)}
                  className="px-3 py-2 bg-gray-300 hover:bg-gray-400 text-gray-700 rounded text-sm transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Tasks List */}
        <div className="space-y-3">
          {tasks.map((task) => {
            const assignedAgent = agents.find(a => a.id === task.assignedTo);
            return (
              <div key={`${task.id}-${task.createdAt instanceof Date ? task.createdAt.getTime() : task.createdAt}`}
                   className="p-3 border border-gray-200 rounded-lg">
                <div className="flex items-start justify-between mb-2">
                  <h5 className="font-medium text-gray-900 text-sm">{task.title}</h5>
                  <div className="flex items-center space-x-1">
                    {getTaskStatusIcon(task.status)}
                    <span className={`px-2 py-1 rounded-full text-xs ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                  </div>
                </div>
                
                {task.description && (
                  <p className="text-sm text-gray-600 mb-2 break-words">{task.description}</p>
                )}
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs text-gray-500">
                    <span>{assignedAgent?.name}</span>
                    <span className="capitalize">{task.status}</span>
                  </div>
                  
                  {task.status === 'pending' && (
                    <button
                      onClick={() => {
                        // FIXED: Always pass taskId to prevent duplicates
                        const taskDescription = task.title + (task.description ? ': ' + task.description : '');
                        // FIXED: Pass task metadata as explicit context for test generation
                        if (task.metadata?.isTestGeneration) {
                          onSimulateContribution(task.assignedTo, taskDescription, task.id, {
                            sourceFilePath: task.metadata.sourceFilePath,
                            sourceContent: task.metadata.sourceContent
                          });
                        } else {
                          onSimulateContribution(task.assignedTo, taskDescription, task.id);
                        }
                      }}
                      disabled={isCollaborating}
                      className="p-1 text-blue-500 hover:text-blue-700 disabled:opacity-50 transition-colors"
                      title="Start task"
                    >
                      <Play size={14} />
                    </button>
                  )}
                  
                  {task.status === 'in-progress' && (
                    <div className="p-1 text-blue-500" title="Task in progress">
                      <Clock size={14} className="animate-spin" />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          
          {tasks.length === 0 && (
            <div className="text-center text-gray-500 text-sm py-8">
              No active tasks. Create a task to get started.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};