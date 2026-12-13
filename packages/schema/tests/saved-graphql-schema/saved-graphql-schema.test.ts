import { describe, expect, it } from 'vitest';

import { savedGraphqlSchemaFileSchema } from '../../src/saved-graphql-schema/saved-graphql-schema.js';

describe('the file that names a saved GraphQL schema', () => {
    it('holds the name, and the import that wrote the schema when one did', () => {
        const origin = { kind: 'mandor', sourceId: 'tienda', fingerprint: 'f' };

        expect(savedGraphqlSchemaFileSchema.parse({ name: 'Saga' })).toEqual({ name: 'Saga' });
        expect(savedGraphqlSchemaFileSchema.parse({ name: 'Saga', origin })).toEqual({
            name: 'Saga',
            origin,
        });
    });

    it.each([{ name: ' ' }, {}, { name: 'Saga', origin: { kind: 'mandor', sourceId: '' } }])(
        'refuses %j',
        (file) => {
            expect(savedGraphqlSchemaFileSchema.safeParse(file).success).toBe(false);
        },
    );
});
