import {
    Kind,
    OperationTypeNode,
    parse,
    type FieldNode,
    type OperationDefinitionNode,
} from 'graphql';
import { describe, expect, it } from 'vitest';

import { argumentsOf, definitionsOf, locOf, spanOf } from '../../src/builder/parsed-node.js';

const FIELD: FieldNode = { kind: Kind.FIELD, name: { kind: Kind.NAME, value: 'hero' } };

const OPERATION: OperationDefinitionNode = {
    kind: Kind.OPERATION_DEFINITION,
    operation: OperationTypeNode.QUERY,
    selectionSet: { kind: Kind.SELECTION_SET, selections: [FIELD] },
};

describe('nodes the builder parsed', () => {
    it('gives where a parsed node and a parsed list sit', () => {
        const document = parse('{ a b }');
        const [operation] = document.definitions;

        expect(locOf(document)).toMatchObject({ start: 0, end: 7 });
        expect(
            operation?.kind === Kind.OPERATION_DEFINITION &&
                spanOf(operation.selectionSet.selections),
        ).toMatchObject({
            first: { start: 2, end: 3 },
            last: { start: 4, end: 5 },
        });
    });

    it('refuses a node built by hand, which has no location', () => {
        expect(() => locOf(FIELD)).toThrow('A Field node without a location');
    });

    it('refuses an empty list, which a parse never gives', () => {
        expect(() => spanOf([])).toThrow('A parsed list without items');
    });

    it('reads lists graphql types as optional as empty when absent', () => {
        expect(argumentsOf(FIELD)).toEqual([]);
        expect(definitionsOf(OPERATION)).toEqual([]);
    });
});
