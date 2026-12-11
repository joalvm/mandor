import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { closeRepo, openRepo } from '@mandor/host/testing';
import { writeRepoTree } from '@mandor/store-fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { socketRequestOf } from '../../../../src/main/ws/socket-request.js';

const CONTRACT = z.object({ connectionId: z.string() }).strict();

let root: string;

function read(raw: unknown) {
    return socketRequestOf(CONTRACT, raw, () => Promise.resolve('kept'));
}

beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mandor-socket-request-'));
    await writeRepoTree(root, 'Demo');
});

afterEach(async () => {
    closeRepo();
    await rm(root, { recursive: true, force: true });
});

describe('reading what a window asked of a socket', () => {
    it('places the request in the repo that is open', async () => {
        openRepo(root);

        const request = read({ connectionId: 'echo' });

        expect(request).toMatchObject({
            ok: true,
            value: { data: { connectionId: 'echo' }, place: { root } },
        });
        await expect(
            request.ok ? request.value.place.readSecret('any') : Promise.resolve(''),
        ).resolves.toBe('kept');
    });

    it('refuses what is not the contract before looking at the repo', () => {
        openRepo(root);

        expect(read({ connectionId: 7 })).toMatchObject({
            ok: false,
            error: { code: 'bad-request' },
        });
    });

    it('refuses a request that arrives with no repo open', () => {
        expect(read({ connectionId: 'echo' })).toMatchObject({ ok: false });
    });
});
