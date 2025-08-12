import { vi } from 'vitest';

// Mock localStorage
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
  },
  writable: true,
});

// Mock window.monaco
Object.defineProperty(window, 'monaco', {
  value: {
    editor: {
      defineTheme: vi.fn(),
      setTheme: vi.fn(),
    },
    Range: vi.fn().mockImplementation((startLine, startCol, endLine, endCol) => ({
      startLineNumber: startLine,
      startColumn: startCol,
      endLineNumber: endLine,
      endColumn: endCol,
    })),
  },
  writable: true,
});

// Mock Buffer
Object.defineProperty(global, 'Buffer', {
  value: {
    isBuffer: vi.fn(),
    concat: vi.fn(),
    alloc: vi.fn(),
    from: vi.fn(),
  },
  writable: true,
});

// Mock BrowserFS
Object.defineProperty(window, 'BrowserFS', {
  value: {
    configure: vi.fn((config, callback) => callback(null)),
    BFSRequire: vi.fn(() => ({
      readdir: vi.fn(),
      stat: vi.fn(),
      readFile: vi.fn(),
      writeFile: vi.fn(),
      mkdir: vi.fn(),
    })),
  },
  writable: true,
});