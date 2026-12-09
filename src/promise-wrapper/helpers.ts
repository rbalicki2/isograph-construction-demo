// The maps the fields return and the PromiseWrapper helpers the construction sketch assumes. They depend on
// PromiseWrapper, not on the runtime: the runtime knows nothing about time. Each map belongs to the type of a value,
// not to a field. `Mappable`, `applyDirectly` and `mapNullablePromiseWrapper` are copied from i2
// demos/construction-vanilla/src/promiseHelpers.ts.
import { NOT_SET, type NotSet, type PromiseWrapper, wrapPromise, wrapResolvedValue } from './PromiseWrapper';

/**
 * What a field constructs: its value, and how a function of a record applies to that value. `R` is the record type the
 * function runs on. The result of `map` depends on `T`, which TypeScript cannot name per `map`, so it is `unknown`;
 * each reader's `data` type states it. `map` also accepts its own result as `value`, with a function of what the
 * earlier function returned.
 */
export type Mappable<V, R> = {
  readonly value: V;
  readonly map: <T>(value: V, getSelectionSet: (record: R) => T) => unknown;
};

/** The map of a value that is itself the record: `name {}` gives `{}`, and `HomePage {}` gives `{}`. */
export const applyDirectly = <V, T>(value: V, getSelectionSet: (record: V) => T): T => getSelectionSet(value);

/** The map of a wrapper of a nullable record: the selection set runs on the record once it resolves, unless it is null. */
export const mapNullablePromiseWrapper = <R, T>(
  wrapper: PromiseWrapper<R | null>,
  getSelectionSet: (record: R) => T,
): PromiseWrapper<T | null> => mapPromiseWrapper(wrapper, (record) => (record == null ? null : getSelectionSet(record)));

/**
 * A wrapper that settles as `wrapper` does, with `f` of its value. Pure: it starts nothing and owns nothing, so it has
 * no cleanup. A wrapper that already resolved maps to a resolved wrapper, so reading it does not suspend.
 */
export function mapPromiseWrapper<T, U>(wrapper: PromiseWrapper<T>, f: (value: T) => U): PromiseWrapper<U> {
  const result = wrapper.result;
  // `as Exclude<U, NotSet>`: NOT_SET is private to this library, so `f` cannot return it.
  if (result !== NOT_SET && result.kind === 'Ok') {
    return wrapResolvedValue<U>(f(result.value) as Exclude<U, NotSet>);
  }
  const mapped = wrapPromise<U>(wrapper.promise.then((value) => f(value) as Exclude<U, NotSet>));
  if (result !== NOT_SET) {
    mapped.result = { kind: 'Err', error: result.error };
  }
  return mapped;
}
