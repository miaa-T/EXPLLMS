
import React, { useState } from 'react';
import { cloneRepo, checkoutBranch } from '../utils/gitClient';

const GITHUB_REPO_URL = 'https://github.com/OWNER/REPO.git'; // TODO: Replace with your repo

interface GitInitPanelProps {
  onReady: () => void;
}

export const GitInitPanel: React.FC<GitInitPanelProps> = ({ onReady }) => {
  const [token, setToken] = useState('');
  const [agentBranch, setAgentBranch] = useState('');
  const [status, setStatus] = useState('');

  const handleInit = async () => {
    setStatus('Cloning repository...');
    try {
      await cloneRepo({ url: GITHUB_REPO_URL, token, branch: 'main' });
      setStatus('Cloned. Checking out/creating agent branch...');
      await checkoutBranch(agentBranch);
      setStatus(`Ready! Agent branch '${agentBranch}' checked out.`);
      setTimeout(() => {
        onReady();
      }, 800);
    } catch (err: any) {
      setStatus('Error: ' + (err.message || String(err)));
    }
  };

  return (
    <div className="p-4 bg-gray-800 rounded text-white max-w-md mx-auto mt-8">
      <h2 className="text-lg font-bold mb-2">Initialize Agent Git Workspace</h2>
      <input
        className="w-full p-2 mb-2 rounded bg-gray-700 text-white"
        type="text"
        placeholder="GitHub Personal Access Token"
        value={token}
        onChange={e => setToken(e.target.value)}
      />
      <input
        className="w-full p-2 mb-2 rounded bg-gray-700 text-white"
        type="text"
        placeholder="Agent Branch Name (e.g. agent-1-feature)"
        value={agentBranch}
        onChange={e => setAgentBranch(e.target.value)}
      />
      <button
        className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white font-semibold"
        onClick={handleInit}
        disabled={!token || !agentBranch}
      >
        Clone & Checkout Branch
      </button>
      <div className="mt-2 text-sm text-green-400 min-h-[1.5em]">{status}</div>
    </div>
  );
};
