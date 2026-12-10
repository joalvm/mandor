import { Kind, parse, print, type SelectionSetNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { setPruning } from '../../src/builder/selection-pruning.js';

function rootSet(query: string): SelectionSetNode {
    const [operation] = parse(query).definitions;

    if (operation?.kind !== Kind.OPERATION_DEFINITION) {
        throw new Error('The fixture is not an operation');
    }

    return operation.selectionSet;
}

describe('pruning a field out of a set', () => {
    it('groups neighbours into one run and keeps runs apart around a kept selection', () => {
        const query = '{ a a2: a b a }';
        const pruning = setPruning(rootSet(query), [], 'a');

        expect(pruning?.runs.map(({ start, end }) => query.slice(start, end))).toEqual([
            'a a2: a',
            'a',
        ]);
        expect(pruning?.removed).toHaveLength(3);
    });

    it('goes down every way to the field, and takes a set it empties whole', () => {
        const query = '{ x: hero { id } hero { id name } ...F }';
        const pruning = setPruning(rootSet(query), [{ field: 'hero' }], 'id');

        expect(pruning?.runs.map(({ start, end }) => query.slice(start, end))).toEqual([
            'x: hero { id }',
            'id',
        ]);
        expect(pruning?.removed.map((node) => print(node))).toEqual(['x: hero {\n  id\n}', 'id']);
    });

    it('answers undefined when nothing would be left in the set', () => {
        expect(setPruning(rootSet('{ hero { id } }'), [{ field: 'hero' }], 'id')).toBeUndefined();
    });

    it('cuts nothing when the field is not there', () => {
        expect(setPruning(rootSet('{ hero droid { id } }'), [{ field: 'hero' }], 'id')).toEqual({
            runs: [],
            removed: [],
        });
    });
});
