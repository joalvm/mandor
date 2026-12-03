import type * as Fs from 'node:fs/promises';
import { stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { openRunScratch } from '../../src/collection/run-scratch.js';

/** A folder the system keeps cannot be made for real on every system the suite runs on. */
const refusal = vi.hoisted(() => ({ on: false }));

vi.mock('node:fs/promises', async () => {
    const actual = await vi.importActual<typeof Fs>('node:fs/promises');

    return {
        ...actual,
        rm: (...args: Parameters<typeof actual.rm>) => {
            if (refusal.on) {
                return Promise.reject(Object.assign(new Error('busy'), { code: 'EBUSY' }));
            }

            return actual.rm(...args);
        },
    };
});

afterEach(() => {
    refusal.on = false;
});

function logger() {
    const lines: [string, string][] = [];

    return {
        lines,
        log: (level: 'error' | 'warn', message: string) => {
            lines.push([level, message]);
        },
    };
}

describe('the folder of a run', () => {
    it('is a folder of its own, gone with what it held once the run drops it', async () => {
        const log = logger();
        const scratch = await openRunScratch(log);

        await writeFile(join(scratch.root, 'body'), 'x');
        await scratch.drop();

        await expect(stat(scratch.root)).rejects.toThrow();
        expect(log.lines).toEqual([]);
    });

    it('is written down, never thrown, when the system keeps it', async () => {
        const log = logger();
        const scratch = await openRunScratch(log);

        refusal.on = true;
        await scratch.drop();
        refusal.on = false;
        await scratch.drop();

        expect(log.lines).toEqual([['warn', expect.stringContaining('busy')]]);
    });
});
