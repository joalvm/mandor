import { buildSchema, type GraphQLNamedType } from 'graphql';
import { describe, expect, it } from 'vitest';

import { kindOf } from '../../src/docs/type-kind.js';

const schema = buildSchema(`
  type Query { one: One }
  type One { id: ID }
  interface Named { name: String }
  union Either = One
  enum Size { BIG }
  input Filter { size: Size }
  scalar Date
`);

function typeNamed(name: string): GraphQLNamedType {
    const type = schema.getType(name);

    if (type === undefined) {
        throw new Error(`The schema has no ${name}`);
    }

    return type;
}

describe('the kind of a type', () => {
    it('names each kind the way the docs badge it', () => {
        expect(
            ['One', 'Named', 'Either', 'Size', 'Filter', 'Date', 'ID'].map((name) =>
                kindOf(typeNamed(name)),
            ),
        ).toEqual(['object', 'interface', 'union', 'enum', 'input', 'scalar', 'scalar']);
    });
});
