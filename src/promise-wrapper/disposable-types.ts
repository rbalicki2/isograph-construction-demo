// Copied from @isograph/disposable-types (libs/isograph-disposable-types/src/index.ts).
export type CleanupFn = () => void;
export type ItemCleanupPair<T> = [T, CleanupFn];
