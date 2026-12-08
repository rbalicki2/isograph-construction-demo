// Copied from @isograph/runtime (libs/isograph-runtime/src/PromiseWrapper.ts): PromiseWrapper and the
// functions that create and read one.

export const NOT_SET = Symbol('NOT_SET');
export type NotSet = typeof NOT_SET;

export type Result<T, E> =
  | {
      readonly kind: 'Ok';
      readonly value: T;
    }
  | {
      readonly kind: 'Err';
      readonly error: E;
    };

/**
 * Invariant:
 * Before the promise is resolved, value becomes non-null.
 */
export type PromiseWrapper<T, E = unknown> = {
  readonly promise: Promise<Exclude<T, NotSet>>;
  result: Result<Exclude<T, NotSet>, E> | NotSet;
};

export interface PromiseWrapperOk<T, E = unknown> extends PromiseWrapper<T, E> {
  result: {
    readonly kind: 'Ok';
    readonly value: Exclude<T, NotSet>;
  };
}

export function wrapPromise<T>(
  promise: Promise<Exclude<T, NotSet>>,
): PromiseWrapper<T, unknown> {
  const wrapper: PromiseWrapper<T, unknown> = { promise, result: NOT_SET };
  promise
    .then((v) => {
      wrapper.result = { kind: 'Ok', value: v };
    })
    .catch((e: unknown) => {
      wrapper.result = { kind: 'Err', error: e };
    });
  return wrapper;
}

export function wrapResolvedValue<T>(
  value: Exclude<T, NotSet>,
): PromiseWrapperOk<T, never> {
  return {
    promise: Promise.resolve(value),
    result: {
      kind: 'Ok',
      value,
    },
  };
}

export function readPromise<T, E>(p: PromiseWrapper<T, E>): T {
  const { result } = p;
  if (result !== NOT_SET) {
    const resultKind = result;
    if (resultKind.kind === 'Ok') {
      return resultKind.value;
    } else {
      throw resultKind.error;
    }
  }

  throw p.promise;
}
