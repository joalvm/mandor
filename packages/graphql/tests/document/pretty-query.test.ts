import { describe, expect, it } from 'vitest';

import { prettyQuery } from '../../src/document/pretty-query.js';

describe('laying out a query', () => {
    it('prints a query anew, one field to a line, as GraphiQL prettifies it', () => {
        expect(prettyQuery('query A($id: ID){a(id:$id) b{c}}')).toBe(
            'query A($id: ID) {\n  a(id: $id)\n  b {\n    c\n  }\n}',
        );
    });

    /** What the query parses to has no comments: GraphiQL loses them the same way. */
    it('drops the comments, which the parsed query does not keep', () => {
        expect(prettyQuery('# all of it\n{ a }')).toBe('{\n  a\n}');
    });

    it('leaves a query that does not parse to its author', () => {
        expect(prettyQuery('{ a')).toBeNull();
        expect(prettyQuery('')).toBeNull();
    });
});
