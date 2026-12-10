import { Kind, parse, type ASTNode, type OperationDefinitionNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { applyTextEdits } from '../../src/builder/text-edits.js';
import { unusedDefinitionEdits } from '../../src/builder/unused-variables.js';

function operationOf(query: string): OperationDefinitionNode {
    const [operation] = parse(query).definitions;

    if (operation?.kind !== Kind.OPERATION_DEFINITION) {
        throw new Error('The fixture is not an operation');
    }

    return operation;
}

function afterRemoving(query: string, field: string): string {
    const operation = operationOf(query);
    const removed: ASTNode[] = operation.selectionSet.selections.filter(
        (selection) => selection.kind === Kind.FIELD && selection.name.value === field,
    );

    return applyTextEdits(query, unusedDefinitionEdits(query, operation, removed));
}

describe('the definitions a removal leaves unused', () => {
    it('drops the definitions only the removed nodes used', () => {
        expect(afterRemoving('query Q($a: Int, $b: Int) { x(v: $a) y(v: $b) }', 'x')).toBe(
            'query Q($b: Int) { x(v: $a) y(v: $b) }',
        );
    });

    it('keeps a definition used elsewhere, in a directive too', () => {
        const query = 'query Q($a: Int, $s: Boolean = false) { x(v: $a, w: $s) y @skip(if: $s) }';

        expect(afterRemoving(query, 'x')).toBe(
            'query Q($s: Boolean = false) { x(v: $a, w: $s) y @skip(if: $s) }',
        );
    });

    it('keeps a definition the user never used', () => {
        expect(afterRemoving('query Q($a: Int, $z: Int) { x(v: $a) y }', 'x')).toBe(
            'query Q($z: Int) { x(v: $a) y }',
        );
    });
});
