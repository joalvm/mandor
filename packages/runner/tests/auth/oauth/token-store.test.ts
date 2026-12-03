import { describe, expect, it } from 'vitest';

import { memoryTokenStore } from '../../../src/auth/oauth/token-store.js';

const TOKEN = { accessToken: 'held', expiresAt: 5 };

describe('a token store in memory', () => {
    it('has nothing until a token is written, and serves it afterwards', async () => {
        const store = memoryTokenStore();

        expect(await store.read('/origin', 'key')).toBeNull();

        await store.write('/origin', 'key', TOKEN);

        expect(await store.read('/origin', 'key')).toEqual(TOKEN);
    });

    it('keeps the tokens of two origins apart under the same key', async () => {
        const store = memoryTokenStore();

        await store.write('/one', 'key', TOKEN);

        expect(await store.read('/two', 'key')).toBeNull();
    });

    it('shares nothing between two stores', async () => {
        const first = memoryTokenStore();

        await first.write('/origin', 'key', TOKEN);

        expect(await memoryTokenStore().read('/origin', 'key')).toBeNull();
    });
});
