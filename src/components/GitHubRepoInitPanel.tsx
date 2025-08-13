import React, { useState } from 'react';
import { ensureRepoExists } from '../utils/githubRepoUtils';
import { initializeProjectWithGitHub } from '../utils/initializeProjectWithGitHub';

// Debug logging utility
function debugLog(message: string, data?: any) {
  console.log(`[GitHubInit Debug] ${message}`, data || '');
}

export const GitHubRepoInitPanel: React.FC<{ onReady: (repo: string, owner: string, token: string) => void }> = ({ onReady }) => {
  const [token, setToken] = useState('');
  const [repo, setRepo] = useState('Experiment');
  const [owner, setOwner] = useState('');
  const [status, setStatus] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleInit = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setStatus('Checking repository...');
    debugLog('Starting GitHub repo initialization', { repo, owner, token: token ? '***' : 'empty' });
    
    try {
      // Get authenticated user if owner not set
      let repoOwner = owner;
      if (!repoOwner) {
        debugLog('Fetching authenticated user...');
        setStatus('Fetching user info...');
        const res = await fetch('https://api.github.com/user', {
          headers: { Authorization: `token ${token}` },
        });
        const user = await res.json();
        repoOwner = user.login;
        setOwner(repoOwner);
        debugLog('Authenticated user:', repoOwner);
      }
      
      debugLog('Ensuring repository exists...');
      setStatus('Checking/creating repository...');
      const result = await ensureRepoExists({ token, repo, owner: repoOwner });
      debugLog('Repository check result:', result);
      
      if (result.exists) {
        setStatus('Repository exists.');
      } else if (result.created) {
        setStatus('Repository created! Creating Orchestrator branch with initial code...');
        debugLog('Repository created, initializing with code...');
        
        try {
          // Push initial code to main branch
          const repoUrl = `https://github.com/${repoOwner}/${repo}.git`;
          setStatus('Setting up Orchestrator branch with initial files...');
          await initializeProjectWithGitHub({
            repoUrl,
            token,
            author: { name: repoOwner, email: `${repoOwner}@users.noreply.github.com` },
          });
          debugLog('Initial code pushed successfully');
          setStatus('Initial code pushed to Orchestrator branch!');
        } catch (initError: any) {
          debugLog('Initial code push failed, but repository exists:', initError);
          setStatus('Repository created successfully! (Initial code setup can be done later)');
          // Don't throw error - repository was created successfully
        }
      }
      
      debugLog('Repository initialization complete, calling onReady...');
      setStatus('Setup complete! Loading editor...');
      setTimeout(() => onReady(repo, repoOwner, token), 1000);
    } catch (err: any) {
      debugLog('Repository initialization failed:', err);
      if (err.message && err.message.includes('Buffer')) {
        setStatus('Repository created but initial setup incomplete. You can continue and set up the code manually.');
        // Still call onReady since the repo was likely created
        setTimeout(() => onReady(repo, repoOwner, token), 2000);
      } else {
        setStatus('Error: ' + (err.message || String(err)));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="p-4 bg-gray-800 rounded text-white max-w-md mx-auto mt-8">
      <h2 className="text-lg font-bold mb-2">Connect to GitHub & Initialize Repo</h2>
      <input
        className="w-full p-2 mb-2 rounded bg-gray-700 text-white"
        type="text"
        placeholder="GitHub Personal Access Token"
        value={token}
        onChange={e => setToken(e.target.value)}
        disabled={isProcessing}
      />
      <input
        className="w-full p-2 mb-2 rounded bg-gray-700 text-white"
        type="text"
        placeholder="Repository Name"
        value={repo}
        onChange={e => setRepo(e.target.value)}
        disabled={isProcessing}
      />
      <button
        className="w-full bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white font-semibold disabled:opacity-50"
        onClick={handleInit}
        disabled={!token || !repo || isProcessing}
      >
        {isProcessing ? 'Processing...' : 'Check/Create Repository'}
      </button>
      <div className={`mt-2 text-sm min-h-[1.5em] ${status.includes('Error') ? 'text-red-400' : 'text-green-400'}`}>
        {status}
      </div>
    </div>
  );
};
