import { Kind, parse, type SelectionNode, type SelectionSetNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { fieldsNamed, isTypename, matchesStep } from '../../src/builder/step-match.js';

function setOf(query: string): SelectionSetNode {
    const [operation] = parse(query).definitions;

    if (operation?.kind !== Kind.OPERATION_DEFINITION) {
        throw new Error('The fixture is not an operation');
    }

    return operation.selectionSet;
}

const SET = setOf('{ h: hero ... on Droid { id } ... { id } ...F hero __typename }');

function selectionAt(index: number): SelectionNode {
    const selection = SET.selections[index];

    if (selection === undefined) {
        throw new Error(`The fixture has no selection ${String(index)}`);
    }

    return selection;
}

describe('matching a step of a path', () => {
    it('matches a field by its name, whatever its alias', () => {
        expect(matchesStep(selectionAt(0), { field: 'hero' })).toBe(true);
        expect(matchesStep(selectionAt(0), { field: 'h' })).toBe(false);
    });

    it('matches an inline fragment by its type only', () => {
        expect(matchesStep(selectionAt(1), { on: 'Droid' })).toBe(true);
        expect(matchesStep(selectionAt(1), { field: 'Droid' })).toBe(false);
        expect(matchesStep(selectionAt(2), { on: 'Droid' })).toBe(false);
        expect(matchesStep(selectionAt(3), { on: 'F' })).toBe(false);
    });

    it('finds every selection of a field in a set', () => {
        expect(fieldsNamed(SET, 'hero').map(({ alias }) => alias?.value)).toEqual(['h', undefined]);
    });

    it('tells the __typename a composite field enters with', () => {
        expect(SET.selections.map(isTypename)).toEqual([false, false, false, false, false, true]);
    });
});
