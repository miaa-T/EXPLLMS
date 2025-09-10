export interface LogEntry {
  timestamp: number;
  message: string;
  level: 'info' | 'warn' | 'error';
  source?: string;
  details?: any;
}

class LogStore {
  private static instance: LogStore;
  private logs: LogEntry[] = [];
  private subscribers: ((logs: LogEntry[]) => void)[] = [];

  private constructor() {
    // Override console methods to capture logs
    const originalConsole = { ...console };
    
    console.log = (...args: any[]) => {
      this.addLog('info', args.join(' '));
      originalConsole.log(...args);
    };

    console.warn = (...args: any[]) => {
      this.addLog('warn', args.join(' '));
      originalConsole.warn(...args);
    };

    console.error = (...args: any[]) => {
      this.addLog('error', args.join(' '));
      originalConsole.error(...args);
    };
  }

  static getInstance(): LogStore {
    if (!LogStore.instance) {
      LogStore.instance = new LogStore();
    }
    return LogStore.instance;
  }

  private addLog(level: LogEntry['level'], message: string, source?: string, details?: any) {
    const log: LogEntry = {
      timestamp: Date.now(),
      message,
      level,
      source,
      details
    };
    
    this.logs.push(log);
    this.notifySubscribers();
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  subscribe(callback: (logs: LogEntry[]) => void) {
    this.subscribers.push(callback);
    callback([...this.logs]); // Initial call with current logs
    
    return () => {
      const index = this.subscribers.indexOf(callback);
      if (index > -1) {
        this.subscribers.splice(index, 1);
      }
    };
  }

  private notifySubscribers() {
    const logs = [...this.logs];
    this.subscribers.forEach(callback => callback(logs));
  }

  clearLogs() {
    this.logs = [];
    this.notifySubscribers();
  }
}

export const logStore = LogStore.getInstance();
