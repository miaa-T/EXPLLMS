import React, { useState } from 'react';
import { MessageSquare, GitBranch, Check, X, AlertCircle } from 'lucide-react';
import { CodeEdit, AIAgent } from '../types';

interface EditApprovalModalProps {
  edit: CodeEdit;
  agent: AIAgent;
  onApprove: () => void;
  onReject: () => void;
  onComment: (comment: string) => void;
  onPushToBranch: () => void;
  onClose: () => void;
  isProcessing?: boolean;
}

export const EditApprovalModal: React.FC<EditApprovalModalProps> = ({
  edit,
  agent,
  onApprove,
  onReject,
  onComment,
  onPushToBranch,
  onClose,
  isProcessing = false,
}) => {
  const [comment, setComment] = useState('');
  const [showCommentInput, setShowCommentInput] = useState(false);

  const handleComment = () => {
    if (comment.trim()) {
      onComment(comment.trim());
      setComment('');
      setShowCommentInput(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-medium"
              style={{ backgroundColor: agent.color }}
            >
              {agent.name.charAt(0)}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                Code Suggestion from {agent.name}
              </h3>
              <p className="text-sm text-gray-500 capitalize">{agent.role}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
            disabled={isProcessing}
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Reason */}
          <div className="mb-4">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Reason:</h4>
            <p className="text-gray-700 bg-gray-50 p-3 rounded-lg">{edit.reason}</p>
          </div>

          {/* Code Changes */}
          <div className="mb-6">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Proposed Changes:</h4>
            <div className="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-sm overflow-x-auto">
              <pre className="whitespace-pre-wrap">{edit.changes.text}</pre>
            </div>
          </div>

          {/* Comment Input */}
          {showCommentInput && (
            <div className="mb-4">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add a comment about this suggestion..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
                rows={3}
                disabled={isProcessing}
              />
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            {/* Primary Actions */}
            <button
              onClick={onApprove}
              disabled={isProcessing}
              className="flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
            >
              <Check size={16} className="mr-2" />
              {isProcessing ? 'Processing...' : 'Approve & Merge'}
            </button>

            <button
              onClick={onReject}
              disabled={isProcessing}
              className="flex items-center px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
            >
              <X size={16} className="mr-2" />
              Reject
            </button>

            {/* Secondary Actions */}
            <button
              onClick={() => setShowCommentInput(!showCommentInput)}
              disabled={isProcessing}
              className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
            >
              <MessageSquare size={16} className="mr-2" />
              {showCommentInput ? 'Cancel Comment' : 'Add Comment'}
            </button>

            {showCommentInput && (
              <button
                onClick={handleComment}
                disabled={isProcessing || !comment.trim()}
                className="flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
              >
                Post Comment
              </button>
            )}

            <button
              onClick={onPushToBranch}
              disabled={isProcessing}
              className="flex items-center px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
            >
              <GitBranch size={16} className="mr-2" />
              Push to Agent Branch
            </button>
          </div>

          {/* Status Indicator */}
          {isProcessing && (
            <div className="mt-4 flex items-center text-blue-600">
              <AlertCircle size={16} className="mr-2 animate-spin" />
              Processing your request...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};