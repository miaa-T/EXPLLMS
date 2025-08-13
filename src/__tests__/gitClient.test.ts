import { describe, it, expect, beforeEach, vi } from 'vitest';
import { commitAll, createAgentBranch, listBranches, pushBranch } from '../utils/gitClient';
import { ensureBufferReady } from '../utils/bufferPolyfill';

// Mock dependencies
vi.mock('../utils/fsUtils', () => ({
  getFS: vi.fn().mockResolvedValue({
    promises: {
      readdir: vi.fn(),
      stat: vi.fn(),
      readFile: vi.fn(),
      writeFile: vi.fn(),
      mkdir: vi.fn(),
    }
  })
}));

vi.mock('../utils/bufferPolyfill', () => ({
  ensureBufferReady: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('isomorphic-git', () => ({
  add: vi.fn().mockResolvedValue(undefined),
  commit: vi.fn().mockResolvedValue('abc123'),
  branch: vi.fn().mockResolvedValue(undefined),
  checkout: vi.fn().mockResolvedValue(undefined),
  listBranches: vi.fn().mockResolvedValue(['main', 'Orchestrator']),
  currentBranch: vi.fn().mockResolvedValue('main'),
  listRemotes: vi.fn().mockResolvedValue([{ remote: 'origin', url: 'https://github.com/test/repo.git' }]),
  push: vi.fn().mockResolvedValue(undefined),
}));

describe('Enhanced Git Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock Buffer globally
    global.Buffer = {
      isBuffer: vi.fn(),
      concat: vi.fn(),
      alloc: vi.fn(),
      from: vi.fn(),
    } as any;

    // Mock window.Buffer for browser environment
    (global as any).window = {
      Buffer: {
        isBuffer: vi.fn(),
        concat: vi.fn(),
        alloc: vi.fn(),
        from: vi.fn(),
      }
    };
  });

  describe('commitAll with agent support', () => {
    it('should ensure Buffer is ready before committing', async () => {
      const author = { name: 'Test User', email: 'test@example.com' };
      const message = 'Test commit';

      await commitAll({ message, author });

      expect(ensureBufferReady).toHaveBeenCalled();
    });

    it('should handle agent commits with branch creation', async () => {
      const git = await import('isomorphic-git');
      const author = { name: 'Test Agent', email: 'agent@test.com' };
      const message = 'Agent commit';
      const agentId = 'frontend-dev';

      await commitAll({ message, author, agentId });

      expect(ensureBufferReady).toHaveBeenCalled();
      expect(git.add).toHaveBeenCalled();
      expect(git.commit).toHaveBeenCalledWith(
        expect.objectContaining({
          message,
          author
        })
      );
    });

    it('should throw enhanced error if Buffer initialization fails', async () => {
      const mockError = new Error('Buffer init failed');
      vi.mocked(ensureBufferReady).mockRejectedValueOnce(mockError);

      const author = { name: 'Test User', email: 'test@example.com' };
      const message = 'Test commit';

      await expect(commitAll({ message, author })).rejects.toThrow(
        /Buffer initialization failed.*Please refresh the page and try again/
      );
    });

    it('should validate Buffer methods after initialization', async () => {
      // Mock Buffer without required methods
      (global as any).window.Buffer = {};
      
      const author = { name: 'Test User', email: 'test@example.com' };
      const message = 'Test commit';

      await expect(commitAll({ message, author })).rejects.toThrow(
        'Buffer methods validation failed after initialization'
      );
    });
  });

  describe('createAgentBranch with enhanced naming', () => {
    it('should create agent branch with improved naming convention', async () => {
      const git = await import('isomorphic-git');
      vi.mocked(git.listBranches).mockResolvedValue(['main', 'Orchestrator']);
      
      const branchName = await createAgentBranch('frontend-dev', 'frontend');
      
      expect(branchName).toBe('frontend-frontend-dev');
      expect(ensureBufferReady).toHaveBeenCalled();
      expect(git.checkout).toHaveBeenCalledWith(
        expect.objectContaining({ ref: 'Orchestrator' })
      );
      expect(git.branch).toHaveBeenCalledWith(
        expect.objectContaining({ 
          ref: 'frontend-frontend-dev',
          checkout: true 
        })
      );
    });

    it('should handle existing branch checkout', async () => {
      const git = await import('isomorphic-git');
      vi.mocked(git.listBranches).mockResolvedValue(['main', 'Orchestrator', 'frontend-dev-branch']);
      
      const branchName = await createAgentBranch('frontend-dev', 'frontend-dev');
      
      expect(branchName).toBe('frontend-dev-branch');
      expect(git.checkout).toHaveBeenCalledWith(
        expect.objectContaining({ ref: 'frontend-dev-branch' })
      );
    });

    it('should fallback to main branch if Orchestrator checkout fails', async () => {
      const git = await import('isomorphic-git');
      vi.mocked(git.checkout)
        .mockRejectedValueOnce(new Error('Orchestrator not found'))
        .mockResolvedValueOnce(undefined) // main checkout succeeds
        .mockResolvedValueOnce(undefined); // final branch checkout
      
      await createAgentBranch('test-agent', 'tester');
      
      expect(git.checkout).toHaveBeenCalledWith(
        expect.objectContaining({ ref: 'main' })
      );
    });
  });

  describe('pushBranch with agent support', () => {
    it('should ensure Buffer is ready before pushing', async () => {
      await pushBranch({ 
        branch: 'test-branch', 
        token: 'test-token',
        url: 'https://github.com/test/repo.git',
        agentId: 'frontend-dev'
      });

      expect(ensureBufferReady).toHaveBeenCalled();
    });

    it('should handle push with agent ID', async () => {
      const git = await import('isomorphic-git');
      
      await pushBranch({ 
        branch: 'frontend-dev-branch', 
        token: 'test-token',
        url: 'https://github.com/test/repo.git',
        agentId: 'frontend-dev'
      });

      expect(git.push).toHaveBeenCalledWith(
        expect.objectContaining({
          ref: 'frontend-dev-branch'
        })
      );
    });

    it('should throw enhanced error if Buffer fails for push', async () => {
      const mockError = new Error('Buffer push error');
      vi.mocked(ensureBufferReady).mockRejectedValueOnce(mockError);

      await expect(pushBranch({ 
        branch: 'test-branch', 
        token: 'test-token' 
      })).rejects.toThrow(/Push failed due to Buffer initialization/);
    });
  });

  describe('listBranches', () => {
    it('should return list of available branches', async () => {
      const branches = await listBranches();
      
      expect(branches).toEqual(['main', 'Orchestrator']);
    });

    it('should return empty array on error', async () => {
      const git = await import('isomorphic-git');
      vi.mocked(git.listBranches).mockRejectedValueOnce(new Error('Git error'));
      
      const branches = await listBranches();
      
      expect(branches).toEqual([]);
    });
  });
});