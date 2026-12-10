import {
    buildClientSchema,
    GraphQLInt,
    GraphQLObjectType,
    GraphQLSchema,
    GraphQLString,
    introspectionFromSchema,
    type GraphQLArgument,
} from 'graphql';
import { describe, expect, it } from 'vitest';

import { treeArgumentOf } from '../../src/tree/tree-argument.js';
import { sagaSchema } from '../support/saga-schema.js';

function argumentsOf(schema: GraphQLSchema, field: string): readonly GraphQLArgument[] {
    return schema.getQueryType()?.getFields()[field]?.args ?? [];
}

/** A schema built in code keeps the default as a value, not as a literal. */
function codeSchema(): GraphQLSchema {
    return new GraphQLSchema({
        query: new GraphQLObjectType({
            name: 'Query',
            fields: {
                greet: {
                    type: GraphQLString,
                    args: {
                        name: { type: GraphQLString, default: { value: 'world' } },
                        size: { type: GraphQLInt, default: { value: 'big' } },
                    },
                },
            },
        }),
    });
}

describe('an argument as the tree shows it', () => {
    it('writes the type the way a query does and says when the server needs it', () => {
        expect(argumentsOf(sagaSchema(), 'search').map(treeArgumentOf)).toEqual([
            { name: 'text', typeLabel: 'String!', required: true },
            { name: 'first', typeLabel: 'Int', required: false },
            { name: 'filter', typeLabel: 'SearchFilter', required: false },
        ]);
    });

    it('keeps the default as the literal the schema wrote', () => {
        expect(argumentsOf(sagaSchema(), 'hero').map(treeArgumentOf)).toEqual([
            { name: 'episode', typeLabel: 'Episode', required: false, defaultValue: 'NEWHOPE' },
        ]);
    });

    it('keeps the default of a schema read from introspection', () => {
        const schema = buildClientSchema(introspectionFromSchema(sagaSchema()));

        expect(argumentsOf(schema, 'hero').map(treeArgumentOf)[0]?.defaultValue).toBe('NEWHOPE');
    });

    it('writes a default value as a literal, and leaves out one its type cannot hold', () => {
        expect(argumentsOf(codeSchema(), 'greet').map(treeArgumentOf)).toEqual([
            { name: 'name', typeLabel: 'String', required: false, defaultValue: '"world"' },
            { name: 'size', typeLabel: 'Int', required: false },
        ]);
    });

    it('carries the description of the argument', () => {
        const schema = new GraphQLSchema({
            query: new GraphQLObjectType({
                name: 'Query',
                fields: {
                    one: {
                        type: GraphQLInt,
                        args: { id: { type: GraphQLInt, description: 'Which.' } },
                    },
                },
            }),
        });

        expect(argumentsOf(schema, 'one').map(treeArgumentOf)).toEqual([
            { name: 'id', typeLabel: 'Int', required: false, description: 'Which.' },
        ]);
    });
});
