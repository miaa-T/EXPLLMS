import React, { useState } from 'react';
import { format } from 'date-fns';
import { ProjectSnapshot } from '../types';
import { GitBranch, History, Save, Download } from 'lucide-react';

interface VersionControlProps {
  snapshots: ProjectSnapshot[];
  onCreateSnapshot: (name: string, description: string) => void;
}

export const VersionControl: React.FC<VersionControlProps> = ({
  snapshots,
  onCreateSnapshot,
}) => {
  const [showSnapshotForm, setShowSnapshotForm] = useState(false);
  const [snapshotForm, setSnapshotForm] = useState({
    name: '',
    description: '',
  });

  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    if (snapshotForm.name) {
      onCreateSnapshot(snapshotForm.name, snapshotForm.description);
      setSnapshotForm({ name: '', description: '' });
      setShowSnapshotForm(false);
    }
  };

  return (
    <div className="bg-gray-50 border-t border-gray-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <GitBranch size={20} className="text-gray-600" />
          <h4 className="font-medium text-gray-900">Version Control</h4>
        </div>
        
        <button
          onClick={() => setShowSnapshotForm(!showSnapshotForm)}
          className="flex items-center px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
        >
          <Save size={14} className="mr-1" />
          Snapshot
        </button>
      </div>

      {/* Snapshot Form */}
      {showSnapshotForm && (
        <form onSubmit={handleCreateSnapshot} className="mb-4 p-3 bg-white rounded-lg border border-gray-200">
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Snapshot name (e.g., 'Feature complete')"
              value={snapshotForm.name}
              onChange={(e) => setSnapshotForm({ ...snapshotForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              required
            />
            
            <textarea
              placeholder="Description (optional)"
              value={snapshotForm.description}
              onChange={(e) => setSnapshotForm({ ...snapshotForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none"
              rows={2}
            />
            
            <div className="flex space-x-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm transition-colors"
              >
                Create Snapshot
              </button>
              <button
                type="button"
                onClick={() => setShowSnapshotForm(false)}
                className="px-3 py-2 bg-gray-300 hover:bg-gray-400 text-gray-700 rounded text-sm transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Snapshots List */}
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {snapshots.length === 0 ? (
          <div className="text-center text-gray-500 text-sm py-4">
            No snapshots yet. Create one to save the current state.
          </div>
        ) : (
          snapshots.map((snapshot) => (
            <div
              key={snapshot.id}
              className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <History size={16} className="text-gray-400" />
                  <span className="font-medium text-gray-900 text-sm">{snapshot.name}</span>
                </div>
                <div className="text-xs text-gray-500">
                  {format(snapshot.timestamp, 'MMM dd, yyyy HH:mm')} • {snapshot.files.length} files
                </div>
                {snapshot.description && (
                  <div className="text-xs text-gray-600 mt-1">{snapshot.description}</div>
                )}
              </div>
              
              <button
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                title="Export snapshot"
              >
                <Download size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};