import { Kind, parse, type OperationDefinitionNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { marking } from '../../src/builder/marking.js';

const TEXT = 'query Q { hero { id } }';
const DOCUMENT = parse(TEXT);
const CONTEXT = {
    text: TEXT,
    layout: { eol: '\n', unit: '  ' },
    field: { text: 'id', leaf: true },
};
const TARGET = {
    operation: 'query' as const,
    parents: [{ field: 'hero' }],
    name: 'id',
    header: '',
};

function operationOf(): OperationDefinitionNode {
    const [operation] = DOCUMENT.definitions;

    if (operation?.kind !== Kind.OPERATION_DEFINITION) {
        throw new Error('The fixture is not an operation');
    }

    return operation;
}

describe('marking a field in a document', () => {
    it('marks it in the operation chosen, which keeps its name', () => {
        const result = marking(CONTEXT, DOCUMENT, operationOf(), TARGET);

        expect(result.operationName).toBe('Q');
        expect(result.edits).toEqual([]);
        expect(result.found?.name.value).toBe('id');
    });

    it('appends an operation when none was chosen, and names it', () => {
        const result = marking(CONTEXT, DOCUMENT, undefined, TARGET);

        expect(result.operationName).toBe('Query1');
        expect(result.found).toBeUndefined();
        expect(result.edits).toHaveLength(1);
    });
});
