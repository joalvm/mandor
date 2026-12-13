import { join, resolve } from 'node:path';

import { IdError } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import {
    savedGraphqlSchemaFiles,
    savedGraphqlSchemasDir,
} from '../../src/saved-graphql-schema/saved-graphql-schema-path.js';

const root = resolve('mandor-repo');

describe('the files of a saved GraphQL schema', () => {
    it('names its name and its SDL side by side in the schemas folder of the workspace', () => {
        const dir = join(root, 'workspaces', 'tienda', 'graphql-schemas');

        expect(savedGraphqlSchemasDir(root, 'tienda')).toBe(dir);
        expect(savedGraphqlSchemaFiles(root, 'tienda', 'saga')).toEqual({
            yaml: join(dir, 'saga.yaml'),
            sdl: join(dir, 'saga.graphql'),
        });
    });

    it.each(['../../etc', 'a/b', 'Saga', ''])('rejects the id %j', (id) => {
        expect(() => savedGraphqlSchemaFiles(root, 'tienda', id)).toThrow(IdError);
    });

    it('rejects a workspace id that climbs out of the root', () => {
        expect(() => savedGraphqlSchemaFiles(root, '..', 'saga')).toThrow(IdError);
    });
});
