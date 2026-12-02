import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { type HandedAsk, handedValues } from '../../../src/values/handed-values.js';

function ask(fields: Partial<HandedAsk>): HandedAsk {
    return { vars: [], env: {}, declared: [], ...fields };
}

describe('the values handed to a run', () => {
    it('reads each --var at its first "=", keeping an empty value and any "=" after', () => {
        expect(handedValues(ask({ vars: ['token=a=b', 'empty=', 'name=x'] }))).toEqual({
            token: 'a=b',
            empty: '',
            name: 'x',
        });
    });

    it.each(['token', '=value'])('refuses --var %s, which has no name', (written) => {
        expect(() => handedValues(ask({ vars: [written] }))).toThrow(UsageError);
    });

    /** The rest of the process stays out: only a name the run declares is read from it. */
    it('reads MANDOR_VAR_<NAME> only for the names the run declares', () => {
        const env = { MANDOR_VAR_API_KEY: 'k', MANDOR_VAR_OTHER: 'o', PATH: '/bin' };

        expect(handedValues(ask({ env, declared: ['api-key'] }))).toEqual({ 'api-key': 'k' });
    });

    it('lets --var win over the process', () => {
        const values = handedValues(
            ask({ vars: ['token=var'], env: { MANDOR_VAR_TOKEN: 'env' }, declared: ['token'] }),
        );

        expect(values).toEqual({ token: 'var' });
    });

    it('refuses a variable of the process that two declared names fall on', () => {
        const read = (): unknown =>
            handedValues(
                ask({ env: { MANDOR_VAR_API_KEY: 'k' }, declared: ['api-key', 'api_key'] }),
            );

        expect(read).toThrow(
            'MANDOR_VAR_API_KEY would set "api-key" and "api_key": set one of them with --var instead.',
        );
    });

    it('takes the one --var sets when two declared names fall on a variable of the process', () => {
        const values = handedValues(
            ask({
                vars: ['api-key=v'],
                env: { MANDOR_VAR_API_KEY: 'k' },
                declared: ['api-key', 'api_key'],
            }),
        );

        expect(values).toEqual({ api_key: 'k', 'api-key': 'v' });
    });
});
