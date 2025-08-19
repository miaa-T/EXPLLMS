import React, { useState } from 'react';
import { Plus, Folder, FileText, Bot } from 'lucide-react';
import { CreationPreviewModal } from './CreationPreviewModal';
import { creationAnalysisEngine } from '../utils/creationAnalysis';
import { 
  FileCreationSuggestion, 
  DirectoryStructure 
} from '../types/creation';
import { AIAgent } from '../types';

export const AgentCreationDemo: React.FC = () => {
  const [selectedSuggestion, setSelectedSuggestion] = useState<FileCreationSuggestion | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Mock agents
  const agents: AIAgent[] = [
    { id: 'frontend', name: 'React Expert', role: 'frontend', color: '#3B82F6', isActive: true },
    { id: 'backend', name: 'Node.js Pro', role: 'backend', color: '#10B981', isActive: true },
    { id: 'architect', name: 'System Architect', role: 'architect', color: '#8B5CF6', isActive: true },
  ];

  // Mock creation suggestions
  const createMockSuggestion = async (
    type: 'file' | 'directory',
    name: string,
    content?: string,
    structure?: DirectoryStructure,
    agentId: string = 'frontend',
    reason: string = 'Suggested improvement'
  ): Promise<FileCreationSuggestion> => {
    const targetPath = '/repo/src';
    
    // Perform analysis
    const analysis = await creationAnalysisEngine.analyzeCreationSuggestion(
      type, targetPath, name, content, structure
    );
    
    // Create preview
    const preview = await creationAnalysisEngine.createPreview(
      type, targetPath, name, content, structure
    );

    // Generate todo list
    const todoList = await creationAnalysisEngine.generateCreationTodoList(
      type, targetPath, name, content, structure, reason
    );

    return {
      id: `suggestion_${Date.now()}`,
      agentId,
      timestamp: new Date(),
      type,
      targetPath,
      name,
      reason,
      status: 'pending',
      content,
      structure,
      analysis,
      preview,
      todoList,
    };
  };

  // Demo suggestions
  const demoSuggestions = [
    {
      title: 'Create React Component',
      description: 'UserProfile.tsx with TypeScript and props validation',
      type: 'file' as const,
      name: 'UserProfile.tsx',
      agentId: 'frontend',
      reason: 'We need a reusable UserProfile component for the dashboard',
      content: `import React from 'react';
import { User } from '../types/User';

interface UserProfileProps {
  user: User;
  onEdit?: () => void;
  className?: string;
}

export const UserProfile: React.FC<UserProfileProps> = ({
  user,
  onEdit,
  className = ''
}) => {
  return (
    <div className={\`bg-white rounded-lg shadow-md p-6 \${className}\`}>
      <div className="flex items-center space-x-4">
        <img 
          src={user.avatar} 
          alt={user.name}
          className="w-16 h-16 rounded-full object-cover"
        />
        <div className="flex-1">
          <h3 className="text-xl font-semibold text-gray-900">
            {user.name}
          </h3>
          <p className="text-gray-600">{user.email}</p>
          <p className="text-sm text-gray-500">{user.role}</p>
        </div>
        {onEdit && (
          <button 
            onClick={onEdit}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Edit
          </button>
        )}
      </div>
      
      {user.bio && (
        <div className="mt-4">
          <h4 className="font-medium text-gray-900 mb-2">About</h4>
          <p className="text-gray-700">{user.bio}</p>
        </div>
      )}
      
      <div className="mt-4 flex flex-wrap gap-2">
        {user.skills?.map((skill, index) => (
          <span 
            key={index}
            className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
          >
            {skill}
          </span>
        ))}
      </div>
    </div>
  );
};

export default UserProfile;`
    },
    {
      title: 'Create API Utils',
      description: 'api.ts with axios configuration and error handling',
      type: 'file' as const,
      name: 'api.ts',
      agentId: 'backend',
      reason: 'Centralized API configuration will improve maintainability',
      content: `import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';

// API Configuration
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = \`Bearer \${token}\`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    // Handle common errors
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
    }
    
    if (error.response?.status === 429) {
      console.warn('Rate limit exceeded');
    }
    
    return Promise.reject(error);
  }
);

// API methods
export const api = {
  // Generic methods
  get: <T = any>(url: string) => apiClient.get<T>(url),
  post: <T = any>(url: string, data?: any) => apiClient.post<T>(url, data),
  put: <T = any>(url: string, data?: any) => apiClient.put<T>(url, data),
  delete: <T = any>(url: string) => apiClient.delete<T>(url),
  
  // User endpoints
  users: {
    getAll: () => api.get('/users'),
    getById: (id: string) => api.get(\`/users/\${id}\`),
    create: (user: any) => api.post('/users', user),
    update: (id: string, user: any) => api.put(\`/users/\${id}\`, user),
    delete: (id: string) => api.delete(\`/users/\${id}\`),
  },
  
  // Auth endpoints
  auth: {
    login: (credentials: { email: string; password: string }) => 
      api.post('/auth/login', credentials),
    register: (userData: any) => api.post('/auth/register', userData),
    refresh: () => api.post('/auth/refresh'),
    logout: () => api.post('/auth/logout'),
  },
};

export default api;`
    },
    {
      title: 'Create Feature Module',
      description: 'Complete user management module structure',
      type: 'directory' as const,
      name: 'user-management',
      agentId: 'architect',
      reason: 'Organized feature structure will improve code maintainability and scalability',
      structure: {
        name: 'user-management',
        type: 'directory',
        children: [
          {
            name: 'components',
            type: 'directory',
            children: [
              {
                name: 'UserList.tsx',
                type: 'file',
                language: 'typescript',
                content: `import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { UserCard } from './UserCard';
import { useUsers } from '../hooks/useUsers';

export const UserList: React.FC = () => {
  const { users, loading, error, fetchUsers } = useUsers();

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (loading) return <div>Loading users...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Users</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {users.map(user => (
          <UserCard key={user.id} user={user} />
        ))}
      </div>
    </div>
  );
};`
              },
              {
                name: 'UserCard.tsx',
                type: 'file',
                language: 'typescript',
                content: `import React from 'react';
import { User } from '../types';

interface UserCardProps {
  user: User;
  onSelect?: (user: User) => void;
}

export const UserCard: React.FC<UserCardProps> = ({ user, onSelect }) => {
  return (
    <div 
      className="bg-white rounded-lg shadow-md p-4 cursor-pointer hover:shadow-lg transition-shadow"
      onClick={() => onSelect?.(user)}
    >
      <div className="flex items-center space-x-3">
        <img 
          src={user.avatar} 
          alt={user.name}
          className="w-12 h-12 rounded-full"
        />
        <div>
          <h3 className="font-semibold">{user.name}</h3>
          <p className="text-gray-600 text-sm">{user.role}</p>
        </div>
      </div>
    </div>
  );
};`
              }
            ]
          },
          {
            name: 'hooks',
            type: 'directory',
            children: [
              {
                name: 'useUsers.ts',
                type: 'file',
                language: 'typescript',
                content: `import { useState, useCallback } from 'react';
import { User } from '../types';
import { api } from '../../../utils/api';

export const useUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.users.getAll();
      setUsers(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  }, []);

  const createUser = useCallback(async (userData: Omit<User, 'id'>) => {
    try {
      const response = await api.users.create(userData);
      setUsers(prev => [...prev, response.data]);
      return response.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
      throw err;
    }
  }, []);

  return {
    users,
    loading,
    error,
    fetchUsers,
    createUser,
  };
};`
              }
            ]
          },
          {
            name: 'types',
            type: 'directory',
            children: [
              {
                name: 'index.ts',
                type: 'file',
                language: 'typescript',
                content: `export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: string;
  bio?: string;
  skills?: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserFormData {
  name: string;
  email: string;
  role: string;
  bio?: string;
  skills?: string[];
}

export interface UserFilters {
  search?: string;
  role?: string;
  sortBy?: 'name' | 'email' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}`
              }
            ]
          },
          {
            name: 'index.ts',
            type: 'file',
            language: 'typescript',
            content: `export * from './components/UserList';
export * from './components/UserCard';
export * from './hooks/useUsers';
export * from './types';`
          }
        ]
      }
    }
  ];

  const handleSuggestionClick = async (suggestion: any) => {
    setIsProcessing(true);
    try {
      const mockSuggestion = await createMockSuggestion(
        suggestion.type,
        suggestion.name,
        suggestion.content,
        suggestion.structure,
        suggestion.agentId,
        suggestion.reason
      );
      setSelectedSuggestion(mockSuggestion);
    } catch (error) {
      console.error('Failed to create suggestion:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApprove = () => {
    console.log('Approved creation:', selectedSuggestion);
    setSelectedSuggestion(null);
    // Here you would actually create the files/directories
  };

  const handleReject = () => {
    console.log('Rejected creation:', selectedSuggestion);
    setSelectedSuggestion(null);
  };

  const handleComment = (comment: string) => {
    console.log('Comment on creation:', comment, selectedSuggestion);
  };

  const handleRequestChanges = (changes: string) => {
    console.log('Requested changes:', changes, selectedSuggestion);
    setSelectedSuggestion(null);
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Agent File & Folder Creation Demo
        </h1>
        <p className="text-gray-600">
          Agents can now suggest creating files and folders with comprehensive analysis and preview.
        </p>
      </div>

      <div className="grid gap-6">
        {demoSuggestions.map((suggestion, index) => {
          const agent = agents.find(a => a.id === suggestion.agentId)!;
          
          return (
            <div key={index} className="bg-white border border-gray-200 rounded-lg p-6 hover:border-blue-300 transition-colors">
              <div className="flex items-start space-x-4">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold"
                  style={{ backgroundColor: agent.color }}
                >
                  <Bot size={20} />
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <h3 className="text-lg font-semibold">{suggestion.title}</h3>
                    <span className="flex items-center space-x-1 text-sm text-gray-500">
                      {suggestion.type === 'file' ? <FileText size={14} /> : <Folder size={14} />}
                      <span>{suggestion.type}</span>
                    </span>
                  </div>
                  
                  <p className="text-gray-600 mb-2">{suggestion.description}</p>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span>by {agent.name}</span>
                      <span>•</span>
                      <span>{suggestion.name}</span>
                    </div>
                    
                    <button
                      onClick={() => handleSuggestionClick(suggestion)}
                      disabled={isProcessing}
                      className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
                    >
                      <Plus size={16} />
                      <span>{isProcessing ? 'Analyzing...' : 'Review & Create'}</span>
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-700">
                  <strong>Reason:</strong> {suggestion.reason}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Preview Modal */}
      {selectedSuggestion && (
        <CreationPreviewModal
          suggestion={selectedSuggestion}
          agent={agents.find(a => a.id === selectedSuggestion.agentId)!}
          onApprove={handleApprove}
          onReject={handleReject}
          onComment={handleComment}
          onRequestChanges={handleRequestChanges}
          onClose={() => setSelectedSuggestion(null)}
          isProcessing={false}
        />
      )}

      {/* Features List */}
      <div className="mt-12 bg-gray-50 rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Enhanced Features</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <h3 className="font-medium text-gray-900">Deep Analysis</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>• Conflict detection (existing files, naming)</li>
              <li>• Dependency validation</li>
              <li>• Code quality assessment</li>
              <li>• Security vulnerability scanning</li>
              <li>• Naming convention validation</li>
            </ul>
          </div>
          
          <div className="space-y-3">
            <h3 className="font-medium text-gray-900">Comprehensive Preview</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>• File tree visualization</li>
              <li>• Content preview with syntax highlighting</li>
              <li>• Impact analysis on project</li>
              <li>• Integration points identification</li>
              <li>• Before/after comparison</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgentCreationDemo;
