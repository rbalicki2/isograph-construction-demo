// Copied from @isograph/disposable-types (libs/isograph-disposable-types/src/index.ts): the disposable types and
// joinCleanups.
export type CleanupFn = () => void;
export type ItemCleanupPair<T> = [T, CleanupFn];

type ItemsOf<T extends ReadonlyArray<ItemCleanupPair<unknown>>> = {
  [I in keyof T]: T[I] extends ItemCleanupPair<infer V> ? V : never;
};

export function joinCleanups<
  const T extends ReadonlyArray<ItemCleanupPair<unknown>>,
>(...pairs: T): ItemCleanupPair<ItemsOf<T>> {
  const items = pairs.map(([item]) => item) as ItemsOf<T>;
  const dispose: CleanupFn = () => {
    let error: unknown;
    pairs.reduceRight((_, [, cleanup]) => {
      try {
        cleanup();
      } catch (e) {
        error ??= e;
      }
      return undefined;
    }, undefined);
    if (error !== undefined) {
      throw error;
    }
  };
  return [items, dispose];
}
