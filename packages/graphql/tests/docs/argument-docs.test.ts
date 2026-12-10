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

import { argumentDocsOf } from '../../src/docs/argument-docs.js';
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

describe('an argument as the docs show it', () => {
    it('writes the type the way a query does', () => {
        expect(argumentsOf(sagaSchema(), 'search').map(argumentDocsOf)).toEqual([
            { name: 'text', typeLabel: 'String!' },
            { name: 'first', typeLabel: 'Int' },
            { name: 'filter', typeLabel: 'SearchFilter' },
        ]);
    });

    it('keeps the default as the literal the schema wrote', () => {
        expect(argumentsOf(sagaSchema(), 'hero').map(argumentDocsOf)).toEqual([
            { name: 'episode', typeLabel: 'Episode', defaultValue: 'NEWHOPE' },
        ]);
    });

    it('keeps the default of a schema read from introspection', () => {
        const schema = buildClientSchema(introspectionFromSchema(sagaSchema()));

        expect(argumentsOf(schema, 'hero').map(argumentDocsOf)[0]?.defaultValue).toBe('NEWHOPE');
    });

    it('writes a default value as a literal, and leaves out one its type cannot hold', () => {
        expect(argumentsOf(codeSchema(), 'greet').map(argumentDocsOf)).toEqual([
            { name: 'name', typeLabel: 'String', defaultValue: '"world"' },
            { name: 'size', typeLabel: 'Int' },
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

        expect(argumentsOf(schema, 'one').map(argumentDocsOf)).toEqual([
            { name: 'id', typeLabel: 'Int', description: 'Which.' },
        ]);
    });
});

describe('a deprecated argument', () => {
    it('carries why it is deprecated', () => {
        expect(argumentsOf(sagaSchema(), 'droid').map(argumentDocsOf)).toEqual([
            { name: 'id', typeLabel: 'ID!' },
            { name: 'serial', typeLabel: 'String', deprecation: 'Ask by id' },
        ]);
    });
});
