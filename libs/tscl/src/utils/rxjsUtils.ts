import {
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  mergeAll,
  mergeMap,
  Observable,
  OperatorFunction,
  startWith,
  Subject,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';

/**
 * When any observable emits a value, emit the last emitted value from each.
 * If the observables emit a value in the same stack execution, the emissions
 * will be merged in to single emission.
 *
 * @example using bufferedCombineLatest:
 * const sourceOne = interval(3000);
 * const sourceTwo = interval(3000);
 * bufferedCombineLatest([sourceOne, sourceTwo]).subscribe(console.log);
 * // prints:
 * // [0, 0]
 * // [1, 1]
 * // [2, 2]
 *
 * @example combineLatest for comparison:
 * combineLatest([sourceOne, sourceTwo]).subscribe(console.log);
 * // prints:
 * // [0, 0]
 * // [1, 0]
 * // [1, 1]
 * // [2, 1]
 * // [2, 2]
 */
export const bufferedCombineLatest = ((
  values: Parameters<typeof combineLatest>
) => combineLatest(...values).pipe(debounceTime(0))) as typeof combineLatest;

/**
 * Works like switchMap for values where selected "key" are the same.
 * Works like mergeMap for values where selected "key" are different.
 * The incoming values MUST be objects with parameter name passed to switchMapBy as a "key"
 *
 * @example:
 *
 * const sample$ = merge(
 *   timer(0).pipe(mapTo({ id: 1 })),    // 1st
 *   timer(2000).pipe(mapTo({ id: 2 })), // 2nd
 *   timer(2000).pipe(mapTo({ id: 1 })), // 3rd
 *   timer(4000).pipe(mapTo({ id: 3 }))  // 4th
 * );
 *
 * sample$.pipe(
 *   switchMapBy('id', (val) => of(val).pipe(delay(2000)))
 * ).subscribe(console.log);
 *
 * // Output:
 * // {id: 2}
 * // {id: 1}
 * // {id: 3}
 *
 * // The values are object with key "id"
 * // Emission of the first timer is canceled and switched to third timer.
 * // It happens because 1st and 3rd time have the same key and
 * // the first time has not been completed before the emission of the 3rd timer.
 *
 */
export function switchMapBy<T extends object, R>(
  key: keyof T,
  mapFn: (val: T) => Observable<R>
): OperatorFunction<T, R> {
  const sub$ = new Subject<T>();
  return (input$) =>
    input$.pipe(
      tap((value) => {
        sub$.next(value);
      }),
      mergeMap((val) => {
        return mapFn(val).pipe(
          takeUntil(sub$.pipe(filter((i) => i[key] === val[key])))
        );
      })
    );
}

/**
 * Changes observable list elements to separate observables
 */
export const elementsToSubscriptions$ = <T extends object, R>(
  key: string,
  source$: Observable<T[]>,
  pipe: (arg: T) => OperatorFunction<T, any>
) => {
  const activeSubscriptions: Map<string, Subject<void>> = new Map();
  const emittersSubjects: Map<string, Subject<T>> = new Map();
  //@ts-ignore
  // window.activeSubscriptions = activeSubscriptions;
  return source$
    .pipe(
      // For each list, map to an array of observables.
      map((list) => {
        // Array of observables for the current list
        const observables: Observable<any>[] = [];
        const currentIds = new Set(list.map((item) => (item as any)[key]));
        // End observables for elements not in the current list
        for (const [_key, end$] of activeSubscriptions.entries()) {
          if (!currentIds.has(_key)) {
            end$.next();
            activeSubscriptions.delete(_key);
            emittersSubjects.delete(_key);
          }
        }
        for (const item of list) {
          // Emitter
          if (emittersSubjects.has((item as any)[key])) {
            emittersSubjects.get((item as any)[key])!.next(item);
          }

          // Create a new observable for each element in the list
          if (!activeSubscriptions.has((item as any)[key])) {
            const end$ = new Subject<void>();
            activeSubscriptions.set((item as any)[key], end$);
            const emitter$ = new Subject<T>();
            emittersSubjects.set((item as any)[key], emitter$);
            const item$ = emitter$
              .pipe(startWith(item), takeUntil(end$), distinctUntilChanged())
              .pipe(pipe(item));
            observables.push(item$);
          }
        }

        return observables;
      }),
      switchMap((observables) => observables),
      mergeAll()
    )
    .pipe(
      tap({
        finalize: () => {
          // End all observables
          for (const [_key, end$] of activeSubscriptions.entries()) {
            end$.next();
            activeSubscriptions.delete(_key);
            emittersSubjects.delete(_key);
          }
        },
      })
    );
};

/////////## testing code DONT REMOVE IT ##////////////
// let a = 1;
// fromEvent(document, 'click')
//   .pipe(
//     tap(() => {
//       if (a === 1) {
//         console.log(' === 2 ===');
//         a = 2;
//         s.next(ex2());
//       } else if (a === 2) {
//         console.log(' === 3 ===');
//         a = 3;
//         s.next(ex3());
//       } else {
//         console.log(' === 1 ===');
//         a = 1;
//         s.next(ex1());
//       }
//     })
//   )
//   .subscribe();
//
// const _a = {id: 'a', name: 'a'};
// const _a2 = {id: 'a', name: 'a2'};
// const _a3 = {id: 'a', name: 'a2'};
// const _b = {id: 'bbbb', name: 'bbbb'};
// const _c = {id: 'cccccccc', name: 'cccccccc'};
// const ex3 = () => [_b];
// const ex2 = () => [_a2];
// const ex1 = () => [_a];
//
// const s = new BehaviorSubject<{ id: string }[]>(ex1());
//
// const sub = elementsToSubscriptions$('id', s, (item) =>
//   pipe(
//     tap({
//       next: (a) => {
//         console.log('live ');
//       },
//       subscribe: () => {
//         console.log('sub ' + item.id);
//       },
//       finalize: () => {
//         console.log('unsub ' + item.id);
//       }
//     })
//   )
// ).subscribe();
//
// //@ts-ignore
// window.sub = sub;
