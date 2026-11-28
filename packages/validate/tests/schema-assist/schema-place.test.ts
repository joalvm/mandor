import { describe, expect, it } from 'vitest';

import { placeOf } from '../../src/schema-assist/schema-place.js';

describe('where a path of a schema document lands', () => {
    it('lands on the root and on every subschema an applicator holds', () => {
        expect(placeOf([], '2020-12')).toEqual({ kind: 'schema', path: [] });
        expect(placeOf(['properties', 'a', 'items', 'anyOf', 1], '2020-12')).toMatchObject({
            kind: 'schema',
        });
    });

    it('lands inside the value of a keyword, with what is past it', () => {
        expect(placeOf(['properties', 'a', 'required', 0], '2020-12')).toMatchObject({
            keyword: { name: 'required' },
            kind: 'inside',
            rest: [0],
            schema: ['properties', 'a'],
        });
        expect(placeOf(['properties'], '2020-12')).toMatchObject({ kind: 'inside', rest: [] });
    });

    it('leaves the schema for a key no keyword names', () => {
        expect(placeOf(['x-owner', 'type'], '2020-12')).toBeUndefined();
        expect(placeOf([0], '2020-12')).toBeUndefined();
    });

    it('reads the tuples and dependencies of draft-07 by what follows them', () => {
        expect(placeOf(['items', 0], 'draft-07')).toMatchObject({ kind: 'schema' });
        expect(placeOf(['items'], 'draft-07')).toMatchObject({ kind: 'schema' });
        expect(placeOf(['dependencies', 'a'], 'draft-07')).toMatchObject({ kind: 'schema' });
        expect(placeOf(['dependencies', 'a', 0], 'draft-07')).toMatchObject({
            kind: 'inside',
            rest: ['a', 0],
        });
    });
});
