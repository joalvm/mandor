import { Kind, parse, type GraphQLArgument, type OperationDefinitionNode } from 'graphql';
import { describe, expect, it } from 'vitest';

import { applyTextEdits } from '../../src/builder/text-edits.js';
import { bindingOf, definitionEdit } from '../../src/builder/variable-binding.js';
import { sagaSchema } from '../support/saga-schema.js';

const EPISODE = argumentOf('hero', 'episode');

function argumentOf(field: string, name: string): GraphQLArgument {
    const argument = sagaSchema()
        .getQueryType()
        ?.getFields()
        [field]?.args.find((candidate) => candidate.name === name);

    if (argument === undefined) {
        throw new Error(`The schema has no ${field}(${name})`);
    }

    return argument;
}

function operationOf(query: string): OperationDefinitionNode {
    const [operation] = parse(query).definitions;

    if (operation?.kind !== Kind.OPERATION_DEFINITION) {
        throw new Error('The fixture is not an operation');
    }

    return operation;
}

describe('the variable an argument takes', () => {
    it('is the argument’s name when the operation does not define it, or has none', () => {
        expect(bindingOf(undefined, EPISODE)).toEqual({ name: 'episode', defined: false });
        expect(bindingOf(operationOf('query Q { a }'), EPISODE)).toEqual({
            name: 'episode',
            defined: false,
        });
    });

    it('is reused when defined with the same type, numbered past other types', () => {
        expect(bindingOf(operationOf('query Q($episode: Episode) { a }'), EPISODE)).toEqual({
            name: 'episode',
            defined: true,
        });
        expect(
            bindingOf(operationOf('query Q($episode: Int, $episode2: Episode) { a }'), EPISODE),
        ).toEqual({ name: 'episode2', defined: true });
        expect(
            bindingOf(operationOf('query Q($episode: Int, $episode2: ID) { a }'), EPISODE),
        ).toEqual({
            name: 'episode3',
            defined: false,
        });
    });
});

describe('defining a variable in an operation', () => {
    it.each([
        ['query Q($a: Int) { a }', 'query Q($a: Int, $e: Episode) { a }'],
        ['query Q { a }', 'query Q($e: Episode) { a }'],
        ['{ a }', 'query ($e: Episode) { a }'],
        ['query { a }', 'query ($e: Episode) { a }'],
    ])('writes it into %j', (query, defined) => {
        expect(applyTextEdits(query, [definitionEdit(operationOf(query), '$e: Episode')])).toBe(
            defined,
        );
    });
});
