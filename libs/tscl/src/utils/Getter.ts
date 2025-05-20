import { Observable } from 'rxjs';
import { comparer, IEqualsComparer, reaction, toJS } from 'mobx';
import { IGetter } from '../interfaces/common/IGetter';
import check from 'check-types';

export class Getter<OUTPUT> implements IGetter<OUTPUT> {
  public readonly valProxy: () => OUTPUT;
  public readonly val: () => OUTPUT;
  public readonly onChange: (
    fn: (val: OUTPUT, prev: OUTPUT | undefined) => any
  ) => () => void;
  public readonly onAutoChange: (
    fn: (val: OUTPUT, prev: OUTPUT | undefined) => any
  ) => () => void;

  //? add computed?
  constructor(
    valGetter: () => OUTPUT,
    private customComparer?: IEqualsComparer<OUTPUT>
  ) {
    this.valProxy = () => valGetter();
    this.val = () => toJS(valGetter());
    this.onChange = this.createListenerGetter(valGetter, false);
    this.onAutoChange = this.createListenerGetter(valGetter, true);
  }

  private createListenerGetter = <OUTPUT>(
    valGetter: () => any,
    emitImmediately: boolean
  ) => {
    return (fn: (val: OUTPUT, prev: OUTPUT | undefined) => any): (() => void) =>
      reaction(
        () => toJS(valGetter()),
        (cur: any, prev: any) => {
          fn(cur, prev);
        },
        {
          equals: this.customComparer ? this.customComparer : comparer.default,
          fireImmediately: emitImmediately,
        }
      );
  };

  static asObservable<T extends IGetter<any>>(
    getter: T
  ): Observable<T extends IGetter<infer VALUE> ? VALUE : never>;
  static asObservable<T extends IGetter<any>>(
    emitImmediately: boolean,
    getter: T
  ): Observable<T extends IGetter<infer VALUE> ? VALUE : never>;
  static asObservable<T extends IGetter<any>>(
    _arg1: any,
    _arg2?: any
  ): Observable<T extends IGetter<infer VALUE> ? VALUE : never> {
    const getter = (check.boolean(_arg1) ? _arg2 : _arg1) as T;
    const emitImmediately = (check.boolean(_arg1) ? _arg1 : false) as boolean;

    if (emitImmediately) {
      return new Observable((observer) => {
        const unlisten = getter.onAutoChange((status) => {
          observer.next(status); // emit the new status value
        });
        return unlisten;
      });
    } else {
      return new Observable((observer) => {
        const unlisten = getter.onChange((status) => {
          observer.next(status); // emit the new status value
        });
        return unlisten;
      });
    }
  }
}
