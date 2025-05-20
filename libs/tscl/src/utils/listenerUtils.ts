import { firstValueFrom, Observable } from 'rxjs';
import { ListenerCreator } from '../interfaces/common/ListenerCreator';

/**
 * Convert any basic listenerCreator that has format:
 * `listenerCreator(listener: (value: any) => void)`
 * to Observable.
 */
export function asObservable<T>(
  eventHandler: (cb: (a: T) => void) => any
): Observable<T> {
  return new Observable((observer) => {
    const unlisten = eventHandler((a) => {
      observer.next(a);
    });
    return () => unlisten;
  });
}

/**
 * Convert any basic listener that has format:
 * `listenerCreator(listener: (value: any) => void)`
 * to Promise that is resolved with first emitted value.
 */
export function firstValueFromListener<T>(
  eventHandler: (cb: (a: T) => void) => any
): Promise<T> {
  return firstValueFrom(asObservable(eventHandler));
}

/**
 * Convert observable to ListenerCreator that has format:
 * `listenerCreator(listener: (value: any) => void)`
 */
export function asListenerCreator<T>(
  observable: Observable<T>
): ListenerCreator<T> {
  return (fn: (a: T) => void) => {
    const sub = observable.subscribe(fn);
    return sub.unsubscribe.bind(sub);
  };
}
