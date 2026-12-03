import { closeRepo, openRepo } from '@mandor/host/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { inOpenOrigin } from '../../../../src/main/request/in-open-origin.js';

const ROOT = 'mandor-in-open-origin';
const SCHEMA = z.object({ sendId: z.string() });

function readSecret(): Promise<string | null> {
    return Promise.resolve(null);
}

afterEach(() => {
    closeRepo();
});

describe('the request a door of Request reads first', () => {
    it('refuses a request that is not shaped as its door asks', () => {
        openRepo(ROOT);

        const read = inOpenOrigin(SCHEMA, { sendId: 42 }, readSecret);

        expect(read).toMatchObject({ ok: false, error: { code: 'bad-request' } });
    });

    it('refuses a request when no origin is open', () => {
        const read = inOpenOrigin(SCHEMA, { sendId: 'one' }, readSecret);

        expect(read.ok).toBe(false);
    });

    it('answers the request and the place of the open origin it resolves against', () => {
        openRepo(ROOT);

        const read = inOpenOrigin(SCHEMA, { sendId: 'one' }, readSecret);

        expect(read).toEqual({
            ok: true,
            value: { input: { sendId: 'one' }, place: { root: ROOT, repo: 'local', readSecret } },
        });
    });
});
