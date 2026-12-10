import { Kind, parse, type ArgumentNode, type ASTNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { listRemovals } from '../../src/builder/list-removal.js';
import { applyTextEdits } from '../../src/builder/text-edits.js';

function argumentsIn(query: string): readonly ArgumentNode[] {
    const [operation] = parse(query).definitions;
    const [field] =
        operation?.kind === Kind.OPERATION_DEFINITION ? operation.selectionSet.selections : [];

    if (field?.kind !== Kind.FIELD) {
        throw new Error('The fixture has no field');
    }

    return field.arguments ?? [];
}

function without(query: string, names: readonly string[]): string {
    const items = argumentsIn(query);
    const removed = new Set<ASTNode>(items.filter(({ name }) => names.includes(name.value)));

    return applyTextEdits(query, listRemovals(query, items, removed));
}

describe('taking items out of a list in parentheses', () => {
    it('takes out an item with the separator after it while one is kept after it', () => {
        expect(without('{ f(a: 1, b: 2, c: 3) }', ['a', 'b'])).toBe('{ f(c: 3) }');
    });

    it('takes out an item with the separator before it when none is kept after it', () => {
        expect(without('{ f(a: 1, b: 2, c: 3) }', ['c'])).toBe('{ f(a: 1, b: 2) }');
    });

    it('takes out the parentheses and the blank before them when nothing is left', () => {
        expect(without('{ f (a: 1, # one\n b: 2) }', ['a', 'b'])).toBe('{ f }');
    });

    it('takes out nothing when nothing goes', () => {
        expect(without('{ f(a: 1) }', [])).toBe('{ f(a: 1) }');
    });
});
