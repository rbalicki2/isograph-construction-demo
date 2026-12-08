// @isograph/runtime: only what the normalization AST and the entrypoint need. Nothing here knows about time or
// PromiseWrapper, and nothing here logs.
import type { ReactNode } from 'react';
import type { CleanupFn, ItemCleanupPair } from '../promise-wrapper/disposable-types';

export type Component<TRenderProps> = (renderProps: TRenderProps) => ReactNode;

export type JsonValue = null | boolean | number | string | ReadonlyArray<JsonValue> | JsonObject;
export type JsonObject = { readonly [key: string]: JsonValue };

/** The entrypoint's variables by name. */
export type Variables = { readonly [name: string]: JsonValue };

/**
 * Flat, deduplicated, in dependency order: a node refers only to earlier nodes. The last node is the entrypoint's
 * field.
 */
export type NormalizationAst = { readonly nodes: ReadonlyArray<Node> };

/** A field on a record. */
export type Node = {
  /** Called when the node is constructed, not when the AST module is evaluated. */
  readonly field: () => FieldFn;
  readonly args: Args;
  readonly record: RecordRef;
  /** `null` for a field with no selection set, and non-empty otherwise. */
  readonly selects: Selects | null;
};

/** The field's arguments by name. */
export type Args = { readonly [name: string]: ArgumentValue };
export type ArgumentValue =
  | { readonly kind: 'Literal'; readonly value: JsonValue }
  | { readonly kind: 'Variable'; readonly name: string };

export type Selects = readonly [Select, ...ReadonlyArray<Select>];
/** `node` is the index of an earlier node, whose value becomes `data[alias]`. */
export type Select = { readonly alias: string; readonly node: number };

/**
 * 'Root': the entrypoint's root record (here Query's one record), backed by null. Otherwise the index of an earlier node:
 * every field's value backs a record (a named entity's with `to`, the field's anonymous entity's without).
 */
export type RecordRef = 'Root' | number;

/** A field's arguments with the entrypoint's variables substituted. */
export type FieldParameters = { readonly [name: string]: JsonValue };

export type FieldInput = {
  /** The values of the nodes in `selects`, by alias; `null` when `selects` is null. */
  readonly data: unknown;
  readonly parameters: FieldParameters;
  /** The backing data of the record the field sits on. */
  readonly self: unknown;
};

/**
 * A field's constructor, as the AST stores it. Each field declares the precise `data` and `self` its selection set and
 * record give it, so the AST cannot store them under one parameter type. A parameter of type `never` accepts every
 * field without a cast; `construct` calls it as an `UntypedFieldFn`. The compiler guarantees that the values
 * `construct` passes match what each field declares.
 */
export type FieldFn = (input: never) => ItemCleanupPair<unknown>;
type UntypedFieldFn = (input: FieldInput) => ItemCleanupPair<unknown>;

/** A selection set's value is its data. */
export const identity = ({ data }: { readonly data: unknown }): ItemCleanupPair<unknown> => [data, () => {}];

/**
 * One forward pass, synchronously: for each node, call its field with `data` (its selects' values), `parameters` (its
 * args with `variables` substituted) and `self` (its record's value). Returns the last node's value and a cleanup that
 * calls every field's cleanup once, in reverse order.
 *
 * If a field throws, the fields constructed so far are cleaned up in reverse order and the error is rethrown.
 *
 * The returned cleanup throws if called a second time: a second call means two owners dispose the same value, which is
 * a bug in the caller, and a no-op would hide it.
 */
export function construct(ast: NormalizationAst, variables: Variables): ItemCleanupPair<unknown> {
  if (ast.nodes.length === 0) {
    throw new Error('construct: the normalization AST has no nodes; its last node is the entrypoint field.');
  }
  const values: unknown[] = [];
  const cleanups: CleanupFn[] = [];
  try {
    for (const [index, node] of ast.nodes.entries()) {
      // The one place types are erased: see FieldFn.
      const field = node.field() as UntypedFieldFn;
      const [value, cleanup] = field({
        data: node.selects === null ? null : selectionData(node.selects, values, index),
        parameters: substitute(node.args, variables),
        self: node.record === 'Root' ? null : earlierValue(values, node.record, index),
      });
      values.push(value);
      cleanups.push(cleanup);
    }
  } catch (error) {
    throwAll([error, ...runInReverse(cleanups)], 'construct: a field threw, and cleaning up the constructed fields threw.');
  }

  let disposed = false;
  return [
    values[values.length - 1],
    () => {
      if (disposed) {
        throw new Error('construct: the cleanup should only be called once.');
      }
      disposed = true;
      const errors = runInReverse(cleanups);
      if (errors.length > 0) {
        throwAll(errors, 'construct: more than one field cleanup threw.');
      }
    },
  ];
}

/** The value of node `ref`, which must come before node `index`. */
function earlierValue(values: ReadonlyArray<unknown>, ref: number, index: number): unknown {
  if (!Number.isInteger(ref) || ref < 0 || ref >= index) {
    throw new Error(`construct: node ${index} refers to node ${ref}, which does not come before it.`);
  }
  return values[ref];
}

function selectionData(
  selects: Selects,
  values: ReadonlyArray<unknown>,
  index: number,
): { readonly [alias: string]: unknown } {
  return Object.fromEntries(selects.map(({ alias, node }) => [alias, earlierValue(values, node, index)]));
}

/**
 * Each argument with `variables` substituted. An argument whose variable is absent from `variables` is omitted, as
 * in the existing runtime's `childVariables`: an absent variable is an omitted optional argument.
 */
function substitute(args: Args, variables: Variables): FieldParameters {
  return Object.fromEntries(
    Object.entries(args).flatMap(([name, value]) => {
      switch (value.kind) {
        case 'Literal':
          return [[name, value.value]];
        case 'Variable': {
          const substituted = Object.hasOwn(variables, value.name) ? variables[value.name] : undefined;
          return substituted === undefined ? [] : [[name, substituted]];
        }
      }
    }),
  );
}

/** Calls every cleanup, last first, even if some throw. Returns what they threw, in call order. */
function runInReverse(cleanups: ReadonlyArray<CleanupFn>): ReadonlyArray<unknown> {
  const errors: unknown[] = [];
  for (let i = cleanups.length - 1; i >= 0; i--) {
    try {
      cleanups[i]?.();
    } catch (error) {
      errors.push(error);
    }
  }
  return errors;
}

/** Throws the one error, or an AggregateError of all of them, so that no error is dropped. */
function throwAll(errors: ReadonlyArray<unknown>, message: string): never {
  if (errors.length === 1) {
    throw errors[0];
  }
  throw new AggregateError(errors, message);
}
