import { access, chmod, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { inTurn } from '@mandor/store-fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { forgetTexts } from '../../src/repo/known-texts.js';
import { stepDepsOf } from '../../src/sync/step-deps.js';
import { syncStep } from '../../src/sync/sync-step.js';
import { ITEM, request, SEED } from './merge-fixtures.js';
import { diverged, machinesOf, removeMachines, type TwoMachines } from './two-machines.js';

let machines: TwoMachines;

const seeded = machinesOf(SEED);

afterEach(async () => {
    forgetTexts(machines.mine.root);
    vi.unstubAllEnvs();
    await removeMachines(machines);
});

function stepOf(): ReturnType<typeof syncStep> {
    const origin = { ...machines.mine, kind: 'remote' as const };
    const deps = stepDepsOf(origin, () => Promise.resolve({ url: machines.bare.url }), vi.fn());

    return syncStep(origin, deps);
}

/**
 * A send that does not end until the test says so, the way a slow server holds one: a hook of the
 * remote that marks that the send arrived and waits for the release. Mandor runs no hook of its
 * own copy; the remote's are the server's.
 */
async function holdSends(): Promise<{ started: string; release: () => Promise<void> }> {
    const started = join(machines.base, 'pushing');
    const released = join(machines.base, 'released');
    const hook = join(machines.bare.path, 'hooks', 'pre-receive');
    const posix = (path: string): string => path.replaceAll('\\', '/');

    await writeFile(
        hook,
        [
            '#!/bin/sh',
            `touch "${posix(started)}"`,
            `while [ ! -f "${posix(released)}" ]; do sleep 0.05; done`,
            '',
        ].join('\n'),
        'utf8',
    );
    await chmod(hook, 0o755);

    return {
        started,
        release: async () => {
            await writeFile(released, '', 'utf8');
        },
    };
}

describe('a step that sends a merge (sync-step)', () => {
    /** A send can take as long as the network does: the saves of the window do not wait for it. */
    it('lets a write of the window through while the merge is on its way', async () => {
        machines = await seeded();
        await diverged(
            machines,
            { [ITEM]: request('POST', '/sign-in') },
            { [ITEM]: request('PUT', '/login') },
        );

        const held = await holdSends();
        const step = stepOf();
        const writes: Promise<void>[] = [];
        let wrote = false;

        try {
            await vi.waitFor(() => access(held.started), { timeout: 20_000 });
            writes.push(
                inTurn(machines.mine.root, () => {
                    wrote = true;

                    return Promise.resolve();
                }),
            );
            await vi.waitFor(() => {
                expect(wrote).toBe(true);
            });
        } finally {
            await held.release();
        }

        await Promise.all(writes);
        await expect(step).resolves.toBe('clean');
    });
});
