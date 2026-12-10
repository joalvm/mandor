import { describe, expect, it } from 'vitest';

import { withVariable } from '../../src/builder/variables-json.js';

describe('adding a variable to the variables', () => {
    it('adds a key with the sample, formatted like the text around it', () => {
        expect(withVariable('{\r\n    "a": 1\r\n}', 'b', [])).toEqual({
            variables: '{\r\n    "a": 1,\r\n    "b": []\r\n}',
            untouched: false,
        });
    });

    it('reads a blank text as an empty object', () => {
        expect(withVariable('  ', 'b', 0)).toEqual({
            variables: '{\n  "b": 0\n}',
            untouched: false,
        });
    });

    it('accepts a trailing comma and a comment, and keeps them', () => {
        expect(withVariable('{\n  // note\n  "a": 1,\n}', 'b', false).variables).toContain(
            '// note',
        );
    });

    it('leaves a key the user already has', () => {
        expect(withVariable('{"b": 5}', 'b', 0)).toEqual({
            variables: '{"b": 5}',
            untouched: false,
        });
    });

    it.each(['[]', '"text"', '{"a": {{token}}}', '{'])(
        'leaves %j as it was and says so',
        (variables) => {
            expect(withVariable(variables, 'b', 0)).toEqual({ variables, untouched: true });
        },
    );
});
