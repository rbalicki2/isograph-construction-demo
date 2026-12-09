// User.friends, converted by hand like the fields in User.tsx, and the components that render its value.
import { Suspense } from 'react';
import {
  fetchDisposable,
  type ItemCleanupPair,
  joinCleanups,
  type Mappable,
  mapNullablePromiseWrapper,
  type PromiseWrapper,
  readPromise,
} from './promise-wrapper';
import type { Component } from './runtime';
import type { User } from './User';

/**
 * A friend in HomePage's selection: the selection set `{ FriendCard }` on that friend, there once the friend's record
 * is, and null when there is no such user.
 */
export type Friend = PromiseWrapper<{ readonly FriendCard: Component<{ size: number }> } | null>;

/** The map of a list of wrappers of nullable records: each element is mapped as `mapNullablePromiseWrapper` maps it. */
export const mapListOfNullablePromiseWrappers = <R, T>(
  list: ReadonlyArray<PromiseWrapper<R | null>>,
  getSelectionSet: (record: R) => T,
): ReadonlyArray<PromiseWrapper<T | null>> =>
  list.map((wrapper) => mapNullablePromiseWrapper(wrapper, getSelectionSet));

// A list. loadEntrypoint constructs it once, like any other field, and does not know that its value is a list: the
// list is the map's business. The ids are on the user's record, so the list exists as soon as the field does. Each
// friend is its own request, and all friends start in parallel when the field is constructed. The value is one
// PromiseWrapper of the friend's JSON per id, and the map runs the selection set written under `friends` on each
// friend's record once it arrives. The cleanup cancels every request that has not ended; the runtime disposes the
// fields it constructed on each friend's record.

// export const friends = iso(`
//   field User.friends to Array<User>
// `)(({
//   self,
// }: {
//   readonly self: typeof User;
// }): ItemCleanupPair<Mappable<ReadonlyArray<PromiseWrapper<typeof User | null>>, typeof User>> => {
//   const [wrappers, cancel] = joinCleanups(
//     ...self.friendIds.map((id) => fetchDisposable<typeof User | null>(`/users/${id}`)),
//   );
//   return [{ value: wrappers, map: mapListOfNullablePromiseWrappers }, cancel];
// });
export const friends = ({
  self,
}: {
  readonly self: typeof User;
}): ItemCleanupPair<Mappable<ReadonlyArray<PromiseWrapper<typeof User | null>>, typeof User>> => {
  const [wrappers, cancel] = joinCleanups(
    ...self.friendIds.map((id) => fetchDisposable<typeof User | null>(`/users/${id}`)),
  );
  return [{ value: wrappers, map: mapListOfNullablePromiseWrappers }, cancel];
};

/** A fixed-size box per friend, so the fallback and the loaded card take the same space and nothing moves. */
export const FRIEND_SLOT = { width: 170, height: 40, display: 'flex', alignItems: 'center' } as const;

/**
 * Gives each friend its own fixed-size box and boundary, which shows "Loading friend..." until that friend's record
 * arrives. FriendCard puts the friend's image in a boundary of its own.
 */
export function FriendList({ friends }: { readonly friends: ReadonlyArray<Friend> }) {
  return (
    <div style={{ display: 'flex', gap: 16 }}>
      {friends.map((friend, index) => (
        <div key={index} style={FRIEND_SLOT}>
          <Suspense fallback={<span>Loading friend...</span>}>
            <FriendItem friend={friend} />
          </Suspense>
        </div>
      ))}
    </div>
  );
}

/**
 * Reads the friend's selection set, which suspends until the friend's record arrives, then shows the friend's
 * FriendCard, or "No friend" when there is no such user.
 */
function FriendItem({ friend }: { readonly friend: Friend }) {
  const data = readPromise(friend);
  return data === null ? <span>No friend</span> : <data.FriendCard size={32} />;
}
