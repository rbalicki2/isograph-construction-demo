// Query.HomePage, converted by hand like the fields in User.tsx.
import { type Friend, FriendList } from './friends';
import { log } from './log';
import type { ItemCleanupPair, PromiseWrapper } from './promise-wrapper';
import { Suspense } from 'react';
import type { Component } from './runtime';

// data.user.Avatar and data.user.bestFriend.Avatar are Avatar's values, one per record. Each suspends inside its own
// boundary, so each step of the waterfall is visible. data.user.friends is the friends list; the list and each friend's
// avatar suspend inside their own boundaries.

// export const HomePage = iso(`
//   field Query.HomePage {
//     user { Avatar bestFriend { Avatar } friends { FriendAvatar } }
//   }
// `)(({ data }): ItemCleanupPair<Component<{}>> => {
//   console.log('creating HomePage');
//   return [
//     () => (
//       <main>
//         <Suspense fallback={<p>Loading user...</p>}><data.user.Avatar size={48} /></Suspense>
//         <Suspense fallback={<p>Loading best friend...</p>}><data.user.bestFriend.Avatar size={32} /></Suspense>
//         <Suspense fallback={<p>Loading friends...</p>}><FriendList friends={data.user.friends} /></Suspense>
//       </main>
//     ),
//     () => console.log('destroying HomePage'),
//   ];
// });
export const HomePage = ({
  data,
}: {
  readonly data: {
    readonly user: {
      readonly Avatar: Component<{ size: number }>;
      readonly bestFriend: { readonly Avatar: Component<{ size: number }> };
      readonly friends: PromiseWrapper<ReadonlyArray<Friend>>;
    };
  };
}): ItemCleanupPair<Component<{}>> => {
  log('creating HomePage');
  return [
    () => (
      <main>
        <p>User</p>
        <Suspense fallback={<p>Loading user...</p>}>
          <data.user.Avatar size={48} />
        </Suspense>
        <p>Best friend</p>
        <Suspense fallback={<p>Loading best friend...</p>}>
          <data.user.bestFriend.Avatar size={32} />
        </Suspense>
        <p>Friends</p>
        <Suspense fallback={<p>Loading friends...</p>}>
          <FriendList friends={data.user.friends} />
        </Suspense>
      </main>
    ),
    () => log('destroying HomePage'),
  ];
};
