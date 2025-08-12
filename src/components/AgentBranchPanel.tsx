import React, { useState } from 'react';
import { ensureAgentBranch } from '../utils/githubBranchUtils';

export const AgentBranchPanel: React.FC<{
  token: string;
  owner: string;
  repo: string;
  onBranchReady: (branch: string) => void;
}> = ({ token, owner, repo, onBranchReady }) => {
  const [agentBranch, setAgentBranch] = useState('');
  const [status, setStatus] = useState('');

  const handleCreateBranch = async () => {
    setStatus('Checking/creating branch...');
    try {
      const result = await ensureAgentBranch({ token, owner, repo, agentBranch });
      if (result.exists) {
        setStatus('Branch exists.');
      } else if (result.created) {
        setStatus('Branch created!');
      }
      setTimeout(() => onBranchReady(agentBranch), 1000);
    } catch (err: any) {
      setStatus('Error: ' + (err.message || String(err)));
    }
  };

  return (
    <div className="p-4 bg-gray-800 rounded text-white max-w-md mx-auto mt-8">
      <h2 className="text-lg font-bold mb-2">Agent Branch Setup</h2>
      <input
        className="w-full p-2 mb-2 rounded bg-gray-700 text-white"
        type="text"
        placeholder="Agent Branch Name (e.g. agent-1-feature)"
        value={agentBranch}
        onChange={e => setAgentBranch(e.target.value)}
      />
      <button
        className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white font-semibold"
        onClick={handleCreateBranch}
        disabled={!agentBranch}
      >
        Check/Create Branch
      </button>
      <div className="mt-2 text-sm text-green-400 min-h-[1.5em]">{status}</div>
    </div>
  );
};
