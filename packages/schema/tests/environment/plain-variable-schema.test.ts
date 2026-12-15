import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { plainVariableSchema } from '../../src/environment/plain-variable-schema.js';

const variable = { name: 'host', value: '127.0.0.1', enabled: true, secret: false };

describe('plainVariableSchema', () => {
    it('accepts a plain variable', () => {
        expect(plainVariableSchema.parse(variable)).toEqual(variable);
    });

    it('rejects a secret one: the file goes to git and a secret needs an environment', () => {
        expect(plainVariableSchema.safeParse({ ...variable, secret: true }).error?.issues).toEqual([
            expect.objectContaining({
                path: ['secret'],
                message:
                    'A secret variable lives only in an environment, which keeps its value out of the file',
            }),
        ]);
    });

    /** A validator of the published schema reads the rule as the reader checks it. */
    it('tells a JSON Schema that the mark is always false', () => {
        expect(z.toJSONSchema(plainVariableSchema).properties?.['secret']).toMatchObject({
            type: 'boolean',
            const: false,
        });
    });
});
