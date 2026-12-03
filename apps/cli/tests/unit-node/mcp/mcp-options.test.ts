import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { mcpOptions } from '../../../src/mcp/mcp-options.js';

describe('the options of mandor mcp', () => {
    it('reads nothing as every origin of this machine', () => {
        expect(mcpOptions([])).toEqual({ repos: [], origin: null, help: false });
    });

    it('reads every option, --repo as many times as it is written', () => {
        expect(mcpOptions(['--repo', 'a', '--repo', 'b', '--origin', 'Local', '-h'])).toEqual({
            repos: ['a', 'b'],
            origin: 'Local',
            help: true,
        });
    });

    /** Stdout is the protocol: a word an agent passed by mistake must fail before serving. */
    it.each([{ args: ['Payments'] }, { args: ['--json'] }, { args: ['--origin'] }])(
        'refuses $args as a command written wrong',
        ({ args }) => {
            expect(() => mcpOptions(args)).toThrow(UsageError);
        },
    );
});
