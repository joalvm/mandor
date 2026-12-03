import { afterEach, describe, expect, it, vi } from 'vitest';

import manifest from '../../package.json' with { type: 'json' };

const ARGV = process.argv;

/** A write that keeps the text and answers its callback, as a stream does once it is flushed. */
function keptWrite(written: string[]) {
    return (chunk: string | Uint8Array, ...rest: unknown[]): boolean => {
        const done = rest.find((each): each is () => void => typeof each === 'function');

        written.push(String(chunk));
        done?.();

        return true;
    };
}

afterEach(() => {
    process.argv = ARGV;
    vi.restoreAllMocks();
});

describe('the program', () => {
    /** It is the one file that touches the process: it is loaded whole, and its exit is caught. */
    it('prints the version of its manifest and exits 0 once its output is written', async () => {
        const written: string[] = [];
        const listeners = process.listenerCount('SIGINT');

        vi.spyOn(process.stdout, 'write').mockImplementation(keptWrite(written));
        vi.spyOn(process, 'exit').mockImplementation((code) => {
            throw new Error(`exit ${String(code)}`);
        });
        process.argv = [ARGV[0] ?? 'node', 'mandor', '--version'];

        await expect(import('../../src/mandor.js')).rejects.toThrow('exit 0');
        expect(written.join('')).toBe(`${manifest.version}\n`);
        expect(process.listenerCount('SIGINT')).toBe(listeners);
    });

    /**
     * Its streams are the last hand before a log others read. Loaded anew, so the program and the
     * test share the one list of secrets of the session.
     */
    it('never prints a secret of the session, whatever line spells it', async () => {
        const written: string[] = [];

        vi.resetModules();

        const { rememberSessionSecrets } = await import('@mandor/runner');

        rememberSessionSecrets(['workspaces']);
        vi.spyOn(process.stdout, 'write').mockImplementation(keptWrite(written));
        vi.spyOn(process, 'exit').mockImplementation((code) => {
            throw new Error(`exit ${String(code)}`);
        });
        process.argv = [ARGV[0] ?? 'node', 'mandor', '--help'];

        await expect(import('../../src/mandor.js')).rejects.toThrow('exit 0');
        expect(written.join('')).not.toContain('workspaces');
        expect(written.join('')).toContain('List the [redacted] of this machine');
    });
});
