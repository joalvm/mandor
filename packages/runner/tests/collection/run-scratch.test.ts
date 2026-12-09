import type * as FsSync from 'node:fs';
import type * as Fs from 'node:fs/promises';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ProcessEventMap } from 'node:process';

import { bodiesDir } from '@mandor/store-fs';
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

vi.mock('node:fs', async () => {
    const actual = await vi.importActual<typeof FsSync>('node:fs');

    return {
        ...actual,
        rmSync: (...args: Parameters<typeof actual.rmSync>) => {
            if (refusal.on) {
                throw Object.assign(new Error('busy'), { code: 'EBUSY' });
            }

            actual.rmSync(...args);
        },
    };
});

afterEach(() => {
    refusal.on = false;
});

/** A listener of the exit of the process, as it is handed the code it exits with. */
type AtExit = (...args: ProcessEventMap['exit']) => void;

/** What opening a folder added to the listeners of the exit of the process. */
function addedAtExit(before: readonly AtExit[]): AtExit[] {
    return process.listeners('exit').filter((listener) => !before.includes(listener));
}

function exitNow(listeners: readonly AtExit[]): void {
    for (const atExit of listeners) {
        atExit(130);
    }
}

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

    /** A process that exits mid-run, at a second Ctrl+C or a crash, runs no promise any more. */
    it('goes as the process exits while the run holds it, and is let go once dropped', async () => {
        const before = process.listeners('exit');
        const scratch = await openRunScratch(logger());
        const added = addedAtExit(before);

        await writeFile(join(scratch.root, 'body'), 'x');
        exitNow(added);

        await expect(stat(scratch.root)).rejects.toThrow();
        expect(added).toHaveLength(1);
        await scratch.drop();
        expect(process.listeners('exit')).toEqual(before);
    });

    it('is still taken at exit while another run let its own go', async () => {
        const before = process.listeners('exit');
        const first = await openRunScratch(logger());
        const second = await openRunScratch(logger());

        await first.drop();
        exitNow(addedAtExit(before));

        await expect(stat(second.root)).rejects.toThrow();
        expect(addedAtExit(before)).toHaveLength(1);
        await second.drop();
        expect(process.listeners('exit')).toEqual(before);
    });

    /** A throw at exit would change the code the process leaves with. */
    it('stays quiet at exit when the system keeps the folder', async () => {
        const before = process.listeners('exit');
        const scratch = await openRunScratch(logger());

        refusal.on = true;
        expect(() => {
            exitNow(addedAtExit(before));
        }).not.toThrow();
        refusal.on = false;

        expect((await stat(scratch.root)).isDirectory()).toBe(true);
        await scratch.drop();
    });

    it('lets the bodies go and keeps the folder when cleared', async () => {
        const scratch = await openRunScratch(logger());

        await mkdir(bodiesDir(scratch.root), { recursive: true });
        await writeFile(join(bodiesDir(scratch.root), 'body'), 'x');
        await scratch.clear();

        await expect(stat(bodiesDir(scratch.root))).rejects.toThrow();
        expect((await stat(scratch.root)).isDirectory()).toBe(true);
        await scratch.drop();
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
