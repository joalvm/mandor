import { parseArgs } from 'node:util';

import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { usageOf } from '../../../src/cli/usage-of.js';

describe('reading the arguments of a command', () => {
    it('answers what node read', () => {
        const read = usageOf(() =>
            parseArgs({ args: ['--bail'], options: { bail: { type: 'boolean' } } }),
        );

        expect(read.values).toEqual({ bail: true });
    });

    /** A refusal of node is the command written wrong: it exits 2 and says why, not a crash. */
    it('turns the refusal of node into one of usage, with its message', () => {
        const read = (): unknown =>
            usageOf(() => parseArgs({ args: ['--env'], options: { env: { type: 'string' } } }));

        expect(read).toThrow(UsageError);
        expect(read).toThrow("Option '--env <value>' argument missing");
    });

    it('names its error so a log tells it apart', () => {
        expect(new UsageError('wrong').name).toBe('UsageError');
    });
});
