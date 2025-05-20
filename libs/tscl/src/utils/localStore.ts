import { ActionCallError } from '../errors';

type UnionToIntersection<T> = (T extends any ? (x: T) => any : never) extends (
  x: infer R
) => any
  ? R
  : never;
type LocalStoreSetterGenerator<T> = {
  [K in keyof T]: (key: K, value: T[K]) => void;
};
type LocalStoreDeleter<LocalStoreState> = (key: keyof LocalStoreState) => void;

type LocalStoreSetter<LocalStoreState> = UnionToIntersection<
  LocalStoreSetterGenerator<LocalStoreState>[keyof LocalStoreSetterGenerator<LocalStoreState>]
>;
type LocalStoreGetterGenerator<T> = {
  [K in keyof T]: (key: K) => T[K];
};
type LocalStoreGetter<LocalStoreState> = UnionToIntersection<
  LocalStoreGetterGenerator<LocalStoreState>[keyof LocalStoreGetterGenerator<LocalStoreState>]
>;

export const localStore = <LocalStoreState>(moduleName: string) => {
  const makeKey = (key: string) => `${moduleName}_${key}`;

  return {
    setItem: ((key: string, value: any) => {
      const valueJSON = JSON.stringify(value, (_k, v) =>
        typeof v === 'bigint' ? v.toString() : v
      );
      localStorage.setItem(makeKey(key), valueJSON);
    }) as LocalStoreSetter<LocalStoreState>,

    getItem: ((key: string) => {
      const valueJSON = localStorage.getItem(makeKey(key));
      try {
        return valueJSON && valueJSON !== 'undefined'
          ? JSON.parse(valueJSON, (_k, v) =>
            typeof v === 'string' && /^\d+$/.test(v) ? BigInt(v) : v
          )
          : undefined;
      } catch (e) {
        throw new ActionCallError('Cannot get item from local store');
      }
    }) as LocalStoreGetter<LocalStoreState>,

    deleteItem: ((key: keyof LocalStoreState) => {
      localStorage.removeItem(makeKey(String(key)));
    }) as LocalStoreDeleter<LocalStoreState>,
  };
};