import React, { useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import { Send, Check, X, Clock, User } from 'lucide-react';
import { ChatMessage, AIAgent, CodeEdit } from '../types';

interface ChatInterfaceProps {
  messages: ChatMessage[];
  agents: AIAgent[];
  edits: CodeEdit[];
  onSendMessage: (content: string) => void;
  onApproveEdit: (editId: string) => void;
  onRejectEdit: (editId: string) => void;
  isCollaborating: boolean;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  messages,
  agents,
  edits,
  onSendMessage,
  onApproveEdit,
  onRejectEdit,
  isCollaborating,
}) => {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onSendMessage(inputValue.trim());
      setInputValue('');
    }
  };

  const getAgentInfo = (agentId: string) => {
    if (agentId === 'user') {
      return { name: 'You', color: '#6B7280' };
    }
    const agent = agents.find(a => a.id === agentId);
    return agent ? { name: agent.name, color: agent.color } : { name: 'Unknown', color: '#6B7280' };
  };

  const getPendingEdit = (linkedEditId?: string) => {
    if (!linkedEditId) return null;
    return edits.find(e => e.id === linkedEditId);
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Collaboration Chat</h3>
          <div className="flex items-center space-x-2">
            {isCollaborating && (
              <div className="flex items-center text-sm text-blue-600">
                <Clock size={16} className="mr-1 animate-spin" />
                AI Working...
              </div>
            )}
            <div className="flex items-center space-x-1">
              {agents.filter(a => a.isActive).map(agent => (
                <div
                  key={agent.id}
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: agent.color }}
                  title={`${agent.name} is active`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0 max-h-96">
        {messages.map((message) => {
          const agentInfo = getAgentInfo(message.agentId);
          const pendingEdit = getPendingEdit(message.linkedEditId);
          const isUser = message.agentId === 'user';

          return (
            <div
              key={`${message.id}-${message.timestamp.getTime()}`}
              className={`flex items-start space-x-3 ${isUser ? 'flex-row-reverse space-x-reverse' : ''}`}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
                style={{ backgroundColor: agentInfo.color }}
              >
                {isUser ? <User size={16} /> : agentInfo.name.charAt(0)}
              </div>
              
              <div className={`flex-1 ${isUser ? 'text-right' : ''}`}>
                <div className="flex items-center space-x-2 mb-1">
                  <span className="font-medium text-gray-900">{agentInfo.name}</span>
                  <span className="text-xs text-gray-500">
                    {format(message.timestamp, 'HH:mm')}
                  </span>
                  {message.type === 'task-assignment' && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                      Task
                    </span>
                  )}
                  {message.type === 'code-suggestion' && (
                    <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                      Code
                    </span>
                  )}
                </div>
                
                <div className={`bg-gray-100 rounded-lg px-4 py-2 ${isUser ? 'bg-blue-100' : ''}`}>
                  <p className="text-gray-800 break-words">{message.content}</p>
                  
                  {/* Code suggestion approval interface */}
                  {pendingEdit && pendingEdit.status === 'pending' && !isUser && (
                    <div className="mt-3 flex items-center space-x-2">
                      <button
                        onClick={() => {
                          console.log('[ChatInterface] Approve button clicked for edit:', pendingEdit.id);
                          onApproveEdit(pendingEdit.id);
                        }}
                        className="flex items-center px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-sm transition-colors"
                      >
                        <Check size={14} className="mr-1" />
                        Approve
                      </button>
                      <button
                        onClick={() => {
                          console.log('[ChatInterface] Reject button clicked for edit:', pendingEdit.id);
                          onRejectEdit(pendingEdit.id);
                        }}
                        className="flex items-center px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition-colors"
                      >
                        <X size={14} className="mr-1" />
                        Reject
                      </button>
                      <span className="text-xs text-gray-600 break-words">
                        {pendingEdit.reason}
                      </span>
                    </div>
                  )}
                  
                  {pendingEdit && pendingEdit.status === 'approved' && (
                    <div className="mt-2 text-sm text-green-600 flex items-center">
                      <Check size={14} className="mr-1" />
                      Approved and applied
                    </div>
                  )}
                  
                  {pendingEdit && pendingEdit.status === 'rejected' && (
                    <div className="mt-2 text-sm text-red-600 flex items-center">
                      <X size={14} className="mr-1" />
                      Rejected
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-4">
        <form onSubmit={handleSubmit} className="flex space-x-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Type a message or give instructions to AI agents..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-lg transition-colors flex items-center"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
};