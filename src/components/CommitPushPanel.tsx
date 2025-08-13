import React, { useState } from 'react';
import { commitAll, pushBranch, checkoutBranch, getCurrentBranch, clearGitState, initRepo } from '../utils/gitClient';
import * as git from 'isomorphic-git';
import { getFS, clearBrowserFSStorage } from '../utils/fsUtils';
import { ensureAgentBranch } from '../utils/githubBranchUtils';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[CommitPush Debug] ${message}`, data || '');
}

interface CommitPushPanelProps {
  agentBranch: string;
  author: { name: string; email: string };
  token: string;
  owner?: string;
  repo?: string;
  repoUrl?: string;
  onCommitted?: () => void;
  onClose?: () => void;
}

export const CommitPushPanel: React.FC<CommitPushPanelProps> = ({ 
  agentBranch, 
  author, 
  token, 
  owner, 
  repo, 
  repoUrl, 
  onCommitted,
  onClose 
}) => {
  const [commitMsg, setCommitMsg] = useState('Orchestrator branch setup complete');
  const [status, setStatus] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastAction, setLastAction] = useState<'commit' | 'push' | 'commit-push' | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  // Add all files to staging
  const addAllFiles = async (): Promise<void> => {
    debugLog('Adding all files to git staging...');
    const fs = await getFS();
    await git.add({ fs, dir: '/repo', filepath: '.' });
    debugLog('All files added to staging successfully');
  };

  const handleClearGitState = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setStatus('Clearing BrowserFS storage and filesystem...');
    debugLog('User requested git state clear');
    
    try {
      setStatus('Clearing IndexedDB storage...');
      await clearBrowserFSStorage();
      debugLog('BrowserFS storage cleared');
      
      setStatus('Removing all files and git state...');
      await clearGitState();
      debugLog('Git state cleared');
      
      setStatus('Reinitializing with fresh files...');
      await initRepo(true); // Write initial files and add to git
      debugLog('Repository reinitialized with files');
      
      setStatus('Storage, filesystem and git state completely reset!');
      setShowSuccess(true);
    } catch (err: any) {
      debugLog('Clear git state failed:', err);
      setStatus('Error resetting storage: ' + (err.message || String(err)));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCommit = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setLastAction('commit');
    setShowSuccess(false);
    setStatus('Checking branch...');
    debugLog('Starting commit process', { agentBranch, author, owner, repo });
    
    try {
      // Enhancement 4: Enhanced error handling for commit operations
      if (owner && repo) {
        debugLog('Ensuring agent branch exists...');
        await ensureAgentBranch({ token, owner, repo, agentBranch });
        debugLog('Agent branch verified/created');
      }
      
      setStatus('Adding files to staging...');
      debugLog('Adding all files to staging before commit...');
      try {
        await addAllFiles();
        debugLog('Files added to staging successfully');
      } catch (addError: any) {
        if (addError.message && addError.message.includes('Invalid dircache magic')) {
          debugLog('Add failed due to corruption, clearing git state...');
          setStatus('Git corruption detected, clearing and retrying...');
          await clearGitState();
          await initRepo(true);
          debugLog('Git state cleared and files re-added');
        } else {
          throw addError;
        }
      }
      
      setStatus('Committing...');
      debugLog('Checking out branch...');
      await checkoutBranch(agentBranch);
      debugLog('Branch checked out, creating commit...');
      
      // Extract agent ID from branch name for proper agent branch handling
      const agentId = agentBranch.includes('-') ? agentBranch.split('-')[0] : agentBranch;
      await commitAll({ message: commitMsg, author, agentId });
      debugLog('Commit created successfully');
      setStatus('Committed!');
      setShowSuccess(true);
      if (onCommitted) {
        setTimeout(() => onCommitted(), 1000);
      }
    } catch (err: any) {
      debugLog('Commit failed:', err);
      // Enhancement 1: Better error messages for buffer issues
      if (err.message && (err.message.includes('Buffer') || err.message.includes('Invalid dircache magic'))) {
        setStatus('Git Error: Index may be corrupted. Try "Clear Git State" button below. ' + err.message);
      } else {
        setStatus('Error: ' + (err.message || String(err)));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePush = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setLastAction('push');
    setShowSuccess(false);
    setStatus('Checking branch...');
    debugLog('Starting push process', { agentBranch, owner, repo });
    
    try {
      if (owner && repo) {
        debugLog('Ensuring agent branch exists...');
        await ensureAgentBranch({ token, owner, repo, agentBranch });
        debugLog('Agent branch verified/created');
      }
      
      setStatus('Pushing...');
      debugLog('Starting push to GitHub...');
      const pushUrl = repoUrl || (owner && repo ? `https://github.com/${owner}/${repo}.git` : undefined);
      
      // Extract agent ID for proper push handling
      const agentId = agentBranch.includes('-') ? agentBranch.split('-')[0] : agentBranch;
      await pushBranch({ branch: agentBranch, token, url: pushUrl, agentId });
      debugLog('Push completed successfully');
      setStatus('Pushed to GitHub!');
      setShowSuccess(true);
    } catch (err: any) {
      debugLog('Push failed:', err);
      // Enhancement 1: Better error messages for buffer issues
      if (err.message && err.message.includes('Buffer')) {
        setStatus('Buffer Error: Please refresh the page and try again. ' + err.message);
      } else {
        setStatus('Error: ' + (err.message || String(err)));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCommitAndPush = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setLastAction('commit-push');
    setShowSuccess(false);
    debugLog('Starting commit and push sequence');
    
    try {
      // First commit
      setStatus('Preparing commit...');
      if (owner && repo) {
        debugLog('Ensuring agent branch exists...');
        await ensureAgentBranch({ token, owner, repo, agentBranch });
      }
      
      setStatus('Committing...');
      debugLog('Checking out branch and committing...');
      await checkoutBranch(agentBranch);
      
      // Ensure files are added to staging before commit
      debugLog('Adding files to staging before commit...');
      await addAllFiles();
      
      // Ensure files are added to staging before commit
      debugLog('Adding files to staging before commit...');
      await addAllFiles();
      
      // Extract agent ID for proper handling
      const agentId = agentBranch.includes('-') ? agentBranch.split('-')[0] : agentBranch;
      await commitAll({ message: commitMsg, author, agentId });
      debugLog('Commit successful, starting push...');
      
      // Then push
      setStatus('Pushing to GitHub...');
      const pushUrl = repoUrl || (owner && repo ? `https://github.com/${owner}/${repo}.git` : undefined);
      await pushBranch({ branch: agentBranch, token, url: pushUrl, agentId });
      debugLog('Push successful');
      
      setStatus('Committed and pushed successfully!');
      setShowSuccess(true);
      if (onCommitted) {
        setTimeout(() => onCommitted(), 1000);
      }
    } catch (err: any) {
      debugLog('Commit and push failed:', err);
      // Enhancement 1: Better error messages
      if (err.message && err.message.includes('Buffer')) {
        setStatus('Buffer Error: Please refresh the page and try again. ' + err.message);
      } else {
        setStatus('Error: ' + (err.message || String(err)));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="p-6 bg-gray-800 rounded-lg text-white max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">Version Control - {agentBranch}</h2>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xl"
          >
            ×
          </button>
        )}
      </div>
      
      <input
        className="w-full p-3 mb-4 rounded bg-gray-700 text-white border border-gray-600 focus:border-blue-500 outline-none"
        type="text"
        placeholder="Commit message"
        value={commitMsg}
        onChange={e => setCommitMsg(e.target.value)}
        disabled={isProcessing}
      />
      
      <div className="flex space-x-3 mb-4">
        <button
          className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 px-4 py-2 rounded text-white font-semibold transition-colors"
          onClick={handleCommit}
          disabled={isProcessing || !commitMsg.trim()}
        >
          {isProcessing && lastAction === 'commit' ? 'Committing...' : 'Commit'}
        </button>
        <button
          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 px-4 py-2 rounded text-white font-semibold transition-colors"
          onClick={handlePush}
          disabled={isProcessing}
        >
          {isProcessing && lastAction === 'push' ? 'Pushing...' : 'Push'}
        </button>
      </div>
      
      <div className="mb-4">
        <button
          className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 px-4 py-2 rounded text-white font-semibold transition-colors"
          onClick={handleCommitAndPush}
          disabled={isProcessing || !commitMsg.trim()}
        >
          {isProcessing && lastAction === 'commit-push' ? 'Processing...' : 'Commit & Push'}
        </button>
      </div>
      
      {/* Clear Git State Button */}
      <div className="mb-4">
        <button
          className="w-full bg-red-600 hover:bg-red-700 disabled:bg-gray-600 px-4 py-2 rounded text-white font-semibold transition-colors"
          onClick={handleClearGitState}
          disabled={isProcessing}
        >
          {isProcessing && status.includes('Clearing') ? 'Clearing...' : 'Reset Storage & Git (Fix Corruption)'}
        </button>
        <div className="text-xs text-gray-400 mt-1 text-center">
          Clears IndexedDB storage and resets everything
        </div>
      </div>
      
      <div className={`text-sm min-h-[1.5em] p-2 rounded ${
        status.includes('Error') 
          ? 'text-red-400 bg-red-900/20' 
          : showSuccess 
            ? 'text-green-400 bg-green-900/20' 
            : 'text-blue-400 bg-blue-900/20'
      }`}>
        {status}
      </div>
      
      {showSuccess && (
        <div className="mt-4 text-center">
          <div className="text-green-400 font-semibold mb-2">✓ Operation completed successfully!</div>
          <div className="text-sm text-gray-300">
            You can now perform additional operations or close this panel.
          </div>
        </div>
      )}
    </div>
  );
};