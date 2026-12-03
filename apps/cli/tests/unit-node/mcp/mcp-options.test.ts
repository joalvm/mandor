import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { mcpOptions } from '../../../src/mcp/mcp-options.js';
import { NOTHING } from '../support/mcp-session.js';

describe('the options of mandor mcp', () => {
    it('reads nothing as every origin of this machine, and nothing allowed', () => {
        expect(mcpOptions([])).toEqual({ repos: [], origin: null, allow: NOTHING, help: false });
    });

    it('reads every option, --repo as many times as it is written', () => {
        const args = ['--repo', 'a', '--repo', 'b', '--origin', 'Local', '-h'];

        expect(
            mcpOptions([...args, '--allow-execute', '--allow-secrets-env', '--allow-scripts']),
        ).toEqual({
            repos: ['a', 'b'],
            origin: 'Local',
            allow: { execute: true, secretsEnv: true, scripts: true },
            help: true,
        });
    });

    it('opens each permission on its own', () => {
        expect(mcpOptions(['--allow-execute']).allow).toEqual({ ...NOTHING, execute: true });
    });

    /** Without sending, a secret or a script has nowhere to go: the person believed otherwise. */
    it.each([['--allow-secrets-env'], ['--allow-scripts']])(
        'refuses %s without --allow-execute, and says what to add',
        (flag) => {
            expect(() => mcpOptions([flag])).toThrow(/add --allow-execute/u);
        },
    );

    /** Stdout is the protocol: a word an agent passed by mistake must fail before serving. */
    it.each([{ args: ['Payments'] }, { args: ['--json'] }, { args: ['--origin'] }])(
        'refuses $args as a command written wrong',
        ({ args }) => {
            expect(() => mcpOptions(args)).toThrow(UsageError);
        },
    );
});
