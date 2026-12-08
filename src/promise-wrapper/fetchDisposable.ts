// A fake fetch for the demo. It answers from an in-memory table after a fixed delay, and logs when each request starts
// and ends, so the request waterfall shows up in the log.
import { log } from '../log';
import type { ItemCleanupPair } from './disposable-types';
import { type NotSet, type PromiseWrapper, wrapPromise } from './PromiseWrapper';

const DELAY_MS = 1000;

type FakeUser = { readonly avatarUrl: string; readonly bestFriendId: string | null };

function avatarDataUri(color: string, label: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">` +
    `<circle cx="32" cy="32" r="32" fill="${color}"/>` +
    `<text x="32" y="41" font-family="sans-serif" font-size="24" text-anchor="middle" fill="white">${label}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const users: { readonly [id: string]: FakeUser } = {
  u1: { avatarUrl: avatarDataUri('#777777', 'u1'), bestFriendId: 'u2' },
  u2: { avatarUrl: avatarDataUri('#2a7a4b', 'u2'), bestFriendId: null },
};

/** The signed-in user, whom `/user` returns. */
const CURRENT_USER_ID = 'u1';

function respond(url: string): FakeUser | null {
  if (url === '/user') {
    return users[CURRENT_USER_ID] ?? null;
  }
  const id = /^\/users\/([^/]+)$/.exec(url)?.[1];
  if (id !== undefined) {
    return users[id] ?? null;
  }
  throw new Error(`fetchDisposable: no fake response for ${url}`);
}

/**
 * Starts the request now. The wrapper resolves with the response body after DELAY_MS. The cleanup cancels the request
 * if it has not ended; the wrapper of a cancelled request never settles.
 */
export function fetchDisposable<T>(url: string): ItemCleanupPair<PromiseWrapper<T>> {
  log(`request ${url} start`);
  let ended = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<Exclude<T, NotSet>>((resolve, reject) => {
    timer = setTimeout(() => {
      ended = true;
      try {
        // As with a real fetch's JSON, the caller states the body's type T.
        const body = respond(url) as Exclude<T, NotSet>;
        log(`request ${url} end`);
        resolve(body);
      } catch (error) {
        log(`request ${url} failed`);
        reject(error);
      }
    }, DELAY_MS);
  });
  return [
    wrapPromise<T>(promise),
    () => {
      clearTimeout(timer);
      if (!ended) {
        ended = true;
        log(`request ${url} cancelled`);
      }
    },
  ];
}
