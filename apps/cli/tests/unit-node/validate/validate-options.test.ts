import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { validateOptions } from '../../../src/validate/validate-options.js';

describe('validateOptions', () => {
    it('reads the file as written and leaves everything else off', () => {
        expect(validateOptions(['shop.mandor.yaml'])).toEqual({
            paths: ['shop.mandor.yaml'],
            strict: false,
            json: false,
            help: false,
        });
    });

    it('reads each flag wherever it stands among the paths', () => {
        expect(validateOptions(['--strict', 'a.yaml', '--json'])).toMatchObject({
            paths: ['a.yaml'],
            strict: true,
            json: true,
        });
        expect(validateOptions(['-h']).help).toBe(true);
    });

    it('hands every path it was given, for the command to say it takes one', () => {
        expect(validateOptions(['a.yaml', 'b.yaml']).paths).toEqual(['a.yaml', 'b.yaml']);
        expect(validateOptions([]).paths).toEqual([]);
    });

    it('turns an option it does not know into a command written wrong', () => {
        expect(() => validateOptions(['--lenient', 'a.yaml'])).toThrow(UsageError);
        expect(() => validateOptions(['--json=yes'])).toThrow(UsageError);
    });
});
