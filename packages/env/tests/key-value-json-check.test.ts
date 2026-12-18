import { describe, expect, it } from 'vitest';

import { objectCheckOf } from '../src/components/key-value-json/key-value-json-check.js';

const check = objectCheckOf('brackets', 'Write it as an object');

describe('the mark the JSON view adds to what the editor says', () => {
    it('marks the whole of a text that is valid JSON but not an object', () => {
        expect(check('[1, 2]')).toEqual([
            { from: 0, message: 'Write it as an object', severity: 'error', to: 6 },
        ]);
        expect(check('"a"')).toHaveLength(1);
    });

    it('marks nothing in a text the rows are read from', () => {
        expect(check('{ "a": "1" }')).toEqual([]);
        expect(check('{}')).toEqual([]);
    });

    it('leaves a broken text to the marks of the editor, so it is not marked twice', () => {
        expect(check('{ "a": ')).toEqual([]);
    });
});
