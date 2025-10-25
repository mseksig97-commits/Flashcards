type LogLevel = 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  extra?: any;
}

class LoggingService {
  private static instance: LoggingService;
  private logs: LogEntry[] = [];
  private readonly MAX_LOGS = 1000;

  private constructor() {}

  public static getInstance(): LoggingService {
    if (!LoggingService.instance) {
      LoggingService.instance = new LoggingService();
    }
    return LoggingService.instance;
  }

  private addLog(level: LogLevel, message: string, extra?: any) {
    const logEntry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      extra,
    };

    this.logs.unshift(logEntry);
    
    // Garder seulement les MAX_LOGS plus récents
    if (this.logs.length > this.MAX_LOGS) {
      this.logs = this.logs.slice(0, this.MAX_LOGS);
    }

    // Sauvegarder dans localStorage
    try {
      localStorage.setItem('app_logs', JSON.stringify(this.logs.slice(0, 100)));
    } catch (e) {
      console.warn('Impossible de sauvegarder les logs:', e);
    }
  }

  public info(message: string, extra?: any) {
    this.addLog('info', message, extra);
    console.info(message, extra);
  }

  public warn(message: string, extra?: any) {
    this.addLog('warn', message, extra);
    console.warn(message, extra);
  }

  public error(message: string, extra?: any) {
    this.addLog('error', message, extra);
    console.error(message, extra);
  }

  public getLogs(): LogEntry[] {
    return this.logs;
  }

  public clearLogs() {
    this.logs = [];
    localStorage.removeItem('app_logs');
  }

  public exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const logger = LoggingService.getInstance();
export default logger;