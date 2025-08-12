import { describe, it, expect, beforeEach, vi } from 'vitest';
import { commitAll, createAgentBranch, listBranches } from '../utils/gitClient';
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
}));

describe('Git Client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock Buffer globally
    global.Buffer = {
      isBuffer: vi.fn(),
      concat: vi.fn(),
      alloc: vi.fn(),
      from: vi.fn(),
    } as any;
  });

  describe('commitAll', () => {
    it('should ensure Buffer is ready before committing', async () => {
      const author = { name: 'Test User', email: 'test@example.com' };
      const message = 'Test commit';

      await commitAll({ message, author });

      expect(ensureBufferReady).toHaveBeenCalled();
    });

    it('should throw error if Buffer initialization fails', async () => {
      const mockError = new Error('Buffer init failed');
      vi.mocked(ensureBufferReady).mockRejectedValueOnce(mockError);

      const author = { name: 'Test User', email: 'test@example.com' };
      const message = 'Test commit';

      await expect(commitAll({ message, author })).rejects.toThrow(
        'Buffer initialization failed: Error: Buffer init failed. Please refresh the page and try again.'
      );
    });
  });

  describe('createAgentBranch', () => {
    it('should create agent branch with correct naming', async () => {
      const git = await import('isomorphic-git');
      
      const branchName = await createAgentBranch('agent-1', 'frontend');
      
      expect(branchName).toBe('frontend-agent-1');
      expect(git.checkout).toHaveBeenCalledWith(
        expect.objectContaining({ ref: 'Orchestrator' })
      );
      expect(git.branch).toHaveBeenCalledWith(
        expect.objectContaining({ 
          ref: 'frontend-agent-1',
          checkout: true 
        })
      );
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