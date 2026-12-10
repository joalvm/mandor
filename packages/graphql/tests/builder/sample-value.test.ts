import {
    GraphQLBoolean,
    GraphQLEnumType,
    GraphQLFloat,
    GraphQLID,
    GraphQLInputObjectType,
    GraphQLInt,
    GraphQLList,
    GraphQLNonNull,
    GraphQLScalarType,
    GraphQLString,
} from 'graphql';
import { describe, expect, it } from 'vitest';

import { sampleValueOf } from '../../src/builder/sample-value.js';

describe('a sample value for a type', () => {
    it.each([
        ['Int', GraphQLInt, 0],
        ['Float', GraphQLFloat, 0],
        ['Boolean!', new GraphQLNonNull(GraphQLBoolean), false],
        ['String', GraphQLString, ''],
        ['ID', GraphQLID, ''],
        ['a custom scalar', new GraphQLScalarType({ name: 'Date' }), ''],
        ['a list', new GraphQLNonNull(new GraphQLList(GraphQLInt)), []],
        [
            'an input',
            new GraphQLInputObjectType({ name: 'Filter', fields: { a: { type: GraphQLInt } } }),
            {},
        ],
        [
            'an enum',
            new GraphQLEnumType({ name: 'Unit', values: { METER: {}, FOOT: {} } }),
            'METER',
        ],
        ['an enum without values', new GraphQLEnumType({ name: 'Empty', values: {} }), ''],
    ])('gives %s a value to replace', (_type, type, sample) => {
        expect(sampleValueOf(type)).toEqual(sample);
    });
});
