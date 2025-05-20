import { Subject } from 'rxjs';
import { PriorityLevel } from '../types/PriorityLevel';

export type ILog = { priority: PriorityLevel; message: any };

export class Logger {
  private static createdLoggers: Logger[] = [];

  constructor() {
    Logger.createdLoggers.push(this);
  }

  private readonly logs$ = new Subject<ILog>();

  debug(...message: Parameters<(typeof console)['log']>) {
    this.logs$.next({ priority: PriorityLevel.LOW, message });
  }

  info(...message: Parameters<(typeof console)['log']>) {
    this.logs$.next({ priority: PriorityLevel.NORMAL, message });
  }

  warn(...message: Parameters<(typeof console)['log']>) {
    this.logs$.next({ priority: PriorityLevel.HIGH, message });
  }

  onLog = (fn: (a: ILog) => void): (() => void) => {
    const sub = this.logs$.subscribe(fn);
    return sub.unsubscribe.bind(sub);
  };

  static onAllLogs = (fn: (a: ILog) => void): (() => void) => {
    const unlisteners: (() => void)[] = [];
    Logger.createdLoggers.forEach((logger) => {
      unlisteners.push(logger.onLog(fn));
    });
    return () => {
      unlisteners.forEach((unlisten) => {
        unlisten();
      });
    };
  };
}
