import React, { useState, useEffect, useCallback } from 'react';
import { FileNode, FileOperation } from '../types/project';
import { fileSystemManager } from '../utils/fileSystem';
import { 
  Folder, 
  FolderOpen, 
  File, 
  Plus, 
  MoreHorizontal, 
  Edit3, 
  Trash2, 
  Copy,
  Move,
  Search,
  ChevronRight,
  ChevronDown
} from 'lucide-react';

interface FileExplorerProps {
  onFileSelect: (file: FileNode) => void;
  onFileCreate: (path: string, type: 'file' | 'directory') => void;
  onFileDelete: (path: string) => void;
  onFileRename: (path: string, newName: string) => void;
  onFileMove: (sourcePath: string, targetPath: string) => void;
  selectedFilePath?: string;
  className?: string;
}

export const FileExplorer: React.FC<FileExplorerProps> = ({
  onFileSelect,
  onFileCreate,
  onFileDelete,
  onFileRename,
  onFileMove,
  selectedFilePath,
  className = '',
}) => {
  const [fileTree, setFileTree] = useState<FileNode | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set(['/repo']));
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: FileNode;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredNodes, setFilteredNodes] = useState<FileNode[]>([]);
  const [isCreating, setIsCreating] = useState<{
    parentPath: string;
    type: 'file' | 'directory';
  } | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [isRenaming, setIsRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Initialize file system and load tree
  useEffect(() => {
    const initializeFileSystem = async () => {
      try {
        await fileSystemManager.initialize();
        const tree = await fileSystemManager.buildFileTree();
        setFileTree(tree);
      } catch (error) {
        console.error('Failed to initialize file system:', error);
      }
    };

    initializeFileSystem();

    // Set up file system watcher
    const watcherId = 'file-explorer';
    fileSystemManager.addWatcher(watcherId, handleFileSystemChange);

    return () => {
      fileSystemManager.removeWatcher(watcherId);
    };
  }, []);

  // Handle file system changes
  const handleFileSystemChange = useCallback((event: FileOperation) => {
    // Refresh file tree when changes occur
    const refreshTree = async () => {
      const tree = await fileSystemManager.buildFileTree();
      setFileTree(tree);
    };
    
    refreshTree();
  }, []);

  // Filter files based on search query
  useEffect(() => {
    if (!fileTree || !searchQuery) {
      setFilteredNodes([]);
      return;
    }

    const searchFiles = (node: FileNode): FileNode[] => {
      const matches: FileNode[] = [];
      
      if (node.name.toLowerCase().includes(searchQuery.toLowerCase())) {
        matches.push(node);
      }
      
      if (node.children) {
        for (const child of node.children) {
          matches.push(...searchFiles(child));
        }
      }
      
      return matches;
    };

    setFilteredNodes(searchFiles(fileTree));
  }, [fileTree, searchQuery]);

  // Toggle node expansion
  const toggleExpanded = (path: string) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedNodes(newExpanded);
  };

  // Handle file selection
  const handleFileSelect = (node: FileNode) => {
    if (node.type === 'file') {
      onFileSelect(node);
    } else {
      toggleExpanded(node.path);
    }
  };

  // Handle context menu
  const handleContextMenu = (e: React.MouseEvent, node: FileNode) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      node,
    });
  };

  // Close context menu
  const closeContextMenu = () => {
    setContextMenu(null);
  };

  // Handle file creation
  const handleCreateFile = (parentPath: string, type: 'file' | 'directory') => {
    setIsCreating({ parentPath, type });
    setNewItemName('');
  };

  const confirmCreate = async () => {
    if (!isCreating || !newItemName.trim()) return;

    const fullPath = `${isCreating.parentPath}/${newItemName.trim()}`;
    
    try {
      onFileCreate(fullPath, isCreating.type);
      setIsCreating(null);
      setNewItemName('');
    } catch (error) {
      console.error('Failed to create file/directory:', error);
    }
  };

  const cancelCreate = () => {
    setIsCreating(null);
    setNewItemName('');
  };

  // Handle file renaming
  const handleRename = (node: FileNode) => {
    setIsRenaming(node.path);
    setRenameValue(node.name);
    closeContextMenu();
  };

  const confirmRename = async () => {
    if (!isRenaming || !renameValue.trim()) return;

    try {
      onFileRename(isRenaming, renameValue.trim());
      setIsRenaming(null);
      setRenameValue('');
    } catch (error) {
      console.error('Failed to rename file:', error);
    }
  };

  const cancelRename = () => {
    setIsRenaming(null);
    setRenameValue('');
  };

  // Handle file deletion
  const handleDelete = (node: FileNode) => {
    if (window.confirm(`Are you sure you want to delete "${node.name}"?`)) {
      onFileDelete(node.path);
    }
    closeContextMenu();
  };

  // Get file icon
  const getFileIcon = (node: FileNode, isExpanded: boolean = false) => {
    if (node.type === 'directory') {
      return isExpanded ? <FolderOpen size={16} /> : <Folder size={16} />;
    }
    return <File size={16} />;
  };

  // Get file type color
  const getFileTypeColor = (node: FileNode) => {
    if (node.type === 'directory') return 'text-blue-600';
    
    const ext = node.name.split('.').pop()?.toLowerCase();
    const colorMap: { [key: string]: string } = {
      js: 'text-yellow-600',
      jsx: 'text-blue-500',
      ts: 'text-blue-600',
      tsx: 'text-blue-500',
      py: 'text-green-600',
      css: 'text-pink-500',
      scss: 'text-pink-600',
      html: 'text-orange-500',
      json: 'text-gray-600',
      md: 'text-gray-700',
    };
    
    return colorMap[ext || ''] || 'text-gray-500';
  };

  // Render file tree node
  const renderNode = (node: FileNode, depth: number = 0) => {
    const isExpanded = expandedNodes.has(node.path);
    const isSelected = selectedFilePath === node.path;
    const isCurrentlyRenaming = isRenaming === node.path;

    return (
      <div key={node.path}>
        <div
          className={`flex items-center py-1 px-2 hover:bg-gray-100 cursor-pointer select-none ${
            isSelected ? 'bg-blue-100 border-r-2 border-blue-500' : ''
          }`}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => handleFileSelect(node)}
          onContextMenu={(e) => handleContextMenu(e, node)}
        >
          {node.type === 'directory' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleExpanded(node.path);
              }}
              className="mr-1 p-0.5 hover:bg-gray-200 rounded"
            >
              {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
          )}
          
          <span className={`mr-2 ${getFileTypeColor(node)}`}>
            {getFileIcon(node, isExpanded)}
          </span>
          
          {isCurrentlyRenaming ? (
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={cancelRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmRename();
                if (e.key === 'Escape') cancelRename();
              }}
              className="flex-1 px-1 py-0.5 text-sm border border-blue-500 rounded focus:outline-none"
              autoFocus
            />
          ) : (
            <span className="flex-1 text-sm truncate">{node.name}</span>
          )}
          
          {node.isDirty && (
            <span className="w-2 h-2 bg-orange-500 rounded-full ml-2" title="Unsaved changes" />
          )}
        </div>

        {/* Render creation input */}
        {isCreating && isCreating.parentPath === node.path && (
          <div
            className="flex items-center py-1 px-2 bg-gray-50"
            style={{ paddingLeft: `${(depth + 1) * 16 + 8}px` }}
          >
            <span className="mr-2 text-gray-400">
              {isCreating.type === 'directory' ? <Folder size={16} /> : <File size={16} />}
            </span>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              onBlur={cancelCreate}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmCreate();
                if (e.key === 'Escape') cancelCreate();
              }}
              placeholder={`New ${isCreating.type} name`}
              className="flex-1 px-1 py-0.5 text-sm border border-blue-500 rounded focus:outline-none"
              autoFocus
            />
          </div>
        )}

        {/* Render children */}
        {node.type === 'directory' && isExpanded && node.children && (
          <div>
            {node.children.map(child => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // Render search results
  const renderSearchResults = () => {
    if (!searchQuery || filteredNodes.length === 0) return null;

    return (
      <div className="border-t border-gray-200 mt-2 pt-2">
        <div className="text-xs text-gray-500 px-2 mb-2">
          Search Results ({filteredNodes.length})
        </div>
        {filteredNodes.map(node => (
          <div
            key={node.path}
            className={`flex items-center py-1 px-2 hover:bg-gray-100 cursor-pointer ${
              selectedFilePath === node.path ? 'bg-blue-100' : ''
            }`}
            onClick={() => handleFileSelect(node)}
          >
            <span className={`mr-2 ${getFileTypeColor(node)}`}>
              {getFileIcon(node)}
            </span>
            <span className="flex-1 text-sm truncate">{node.name}</span>
            <span className="text-xs text-gray-400 ml-2">
              {node.path.replace('/repo/', '')}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={`bg-white border-r border-gray-200 flex flex-col ${className}`}>
      {/* Header */}
      <div className="p-3 border-b border-gray-200">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-gray-900">Explorer</h3>
          <button
            onClick={() => handleCreateFile('/repo', 'file')}
            className="p-1 hover:bg-gray-100 rounded"
            title="New File"
          >
            <Plus size={16} />
          </button>
        </div>
        
        {/* Search */}
        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-7 pr-3 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto">
        {fileTree && renderNode(fileTree)}
        {renderSearchResults()}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={closeContextMenu}
          />
          <div
            className="fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[160px]"
            style={{
              left: contextMenu.x,
              top: contextMenu.y,
            }}
          >
            {contextMenu.node.type === 'directory' && (
              <>
                <button
                  onClick={() => {
                    handleCreateFile(contextMenu.node.path, 'file');
                    closeContextMenu();
                  }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 flex items-center"
                >
                  <File size={14} className="mr-2" />
                  New File
                </button>
                <button
                  onClick={() => {
                    handleCreateFile(contextMenu.node.path, 'directory');
                    closeContextMenu();
                  }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 flex items-center"
                >
                  <Folder size={14} className="mr-2" />
                  New Folder
                </button>
                <div className="border-t border-gray-200 my-1" />
              </>
            )}
            
            <button
              onClick={() => handleRename(contextMenu.node)}
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 flex items-center"
            >
              <Edit3 size={14} className="mr-2" />
              Rename
            </button>
            
            <button
              onClick={() => handleDelete(contextMenu.node)}
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 text-red-600 flex items-center"
            >
              <Trash2 size={14} className="mr-2" />
              Delete
            </button>
          </div>
        </>
      )}
    </div>
  );
};