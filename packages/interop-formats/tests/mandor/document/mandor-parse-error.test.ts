import { FormatInputError } from '@mandor/interop-core';
import { describe, expect, it } from 'vitest';

import { MandorParseError } from '../../../src/mandor/document/mandor-parse-error.js';

describe('MandorParseError', () => {
    it('carries every problem and says the first as its message', () => {
        const error = new MandorParseError(['workspace.name: invalid', 'docs.0.name: invalid'], []);

        expect(error.problems).toEqual(['workspace.name: invalid', 'docs.0.name: invalid']);
        expect(error.message).toBe('workspace.name: invalid');
        expect(error.name).toBe('MandorParseError');
        expect(error).toBeInstanceOf(FormatInputError);
    });

    it('carries the place of each problem in the file beside the lines that say them', () => {
        const located = [{ path: 'workspace.name', message: 'invalid', line: 5, column: 11 }];
        const error = new MandorParseError(['line 5, column 11: workspace.name: invalid'], located);

        expect(error.located).toEqual(located);
        expect(error.problems).toEqual(['line 5, column 11: workspace.name: invalid']);
    });

    it('still says something when there is no problem to name', () => {
        const error = new MandorParseError([], []);

        expect(error.message).toBe('the file is not a Mandor workspace');
        expect(error.located).toEqual([]);
    });
});
