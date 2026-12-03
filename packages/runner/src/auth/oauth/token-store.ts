import type { StoredToken } from './stored-token.js';

/**
 * Where the tokens of an origin wait between sends. The desktop keeps them ciphered with the
 * keychain of the system; a run without one keeps them as long as its process lives.
 */
export type TokenStore = {
    read: (root: string, key: string) => Promise<StoredToken | null>;
    write: (root: string, key: string, token: StoredToken) => Promise<void>;
};

/** A store that lives and dies with the process: nothing of it reaches the disk. */
export function memoryTokenStore(): TokenStore {
    const held = new Map<string, StoredToken>();

    return {
        read: (root, key) => Promise.resolve(held.get(slotOf(root, key)) ?? null),
        write: (root, key, token) => {
            held.set(slotOf(root, key), token);

            return Promise.resolve();
        },
    };
}

/** Two origins may name the same key: the root keeps their tokens apart. */
function slotOf(root: string, key: string): string {
    return `${root}\u0000${key}`;
}
