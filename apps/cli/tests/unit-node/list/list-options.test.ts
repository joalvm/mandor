import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { listOptions } from '../../../src/list/list-options.js';

describe('the options of mandor ls', () => {
    it('reads nothing as every workspace of this machine, as a tree', () => {
        expect(listOptions([])).toEqual({
            address: null,
            json: false,
            repos: [],
            origin: null,
            help: false,
        });
    });

    it('reads every option', () => {
        expect(
            listOptions([
                'Payments',
                '--json',
                '--repo',
                'a',
                '--repo',
                'b',
                '--origin',
                'Local',
                '--help',
            ]),
        ).toEqual({
            address: 'Payments',
            json: true,
            repos: ['a', 'b'],
            origin: 'Local',
            help: true,
        });
    });

    it.each([{ args: ['--tree'] }, { args: ['Payments', 'Billing'] }, { args: ['--origin'] }])(
        'refuses $args as a command written wrong',
        ({ args }) => {
            expect(() => listOptions(args)).toThrow(UsageError);
        },
    );
});
