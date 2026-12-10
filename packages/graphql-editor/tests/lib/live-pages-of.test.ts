import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

import { livePagesOf } from '../../src/lib/live-pages-of.js';

const SCHEMA = buildSchema('type Query { hero: Hero } type Hero { name: String }');

describe('the pages of the documentation a schema still holds', () => {
    it('keeps every page while the schema holds its type and its field', () => {
        const pages = [{ type: 'Query' }, { type: 'Query', field: 'hero' }, { type: 'Hero' }];

        expect(livePagesOf(SCHEMA, pages)).toBe(pages);
    });

    it('ends the way before the first type the schema lost', () => {
        const pages = [{ type: 'Hero' }, { type: 'Droid' }, { type: 'Query' }];

        expect(livePagesOf(SCHEMA, pages)).toEqual([{ type: 'Hero' }]);
    });

    it('ends the way before a field the type lost', () => {
        const pages = [{ type: 'Hero' }, { type: 'Hero', field: 'height' }];

        expect(livePagesOf(SCHEMA, pages)).toEqual([{ type: 'Hero' }]);
    });
});
