import { editorAt } from '@mandor/ui/testing/editors-in';
import { cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { answeredFacts, drawGraphqlEditor } from '../../support/draw-graphql-editor.js';
import { graphqlCacheOf } from '../../support/graphql-cache.js';

afterEach(cleanup);

const ID_QUERY = 'query Q($id: ID!) { a }';

const FIRST_QUERY = 'query Q($first: Int!) { a(first: $first) }';

/** Two integers: the one that is wrong proves the types are known, so the template beside it counts. */
const PAIR_QUERY = 'query Q($first: Int!, $second: Int) { a(first: $first, second: $second) }';

const TWO_QUERY = 'query A($id: ID!) { a }\nmutation B($name: String!) { b }';

const ID_NOT_DECLARED = "property 'id' is not declared";

const NAME_MISSING = "required property 'name' is missing";

/** What the second operation of the document asks for, against the `id` the first one wrote. */
const B_MARKS = [ID_NOT_DECLARED, NAME_MISSING];

/** A server that knows what `Int` is: without one the type of a value is not checked. */
const FACTS = answeredFacts(graphqlCacheOf('type Query { a(first: Int, second: Int): Int }'));

/** Waits until the editor of the variables, the second one drawn, marks exactly these. */
async function expectMarks(expected: readonly string[]): Promise<void> {
    await waitFor(async () => {
        expect([...(await editorAt(1)).marks()].sort()).toEqual([...expected].sort());
    });
}

/**
 * GraphqlVariablesHalf: the variables are checked against the operation that runs. The shape comes
 * from `variablesSchemaOf` and the editor holds the text to it through `schemaLint`.
 */
describe('the variables checked against the operation that runs', () => {
    it('marks a variable the operation needs and the text leaves out', async () => {
        drawGraphqlEditor({ query: ID_QUERY, variables: '{}' });

        await expectMarks(["required property 'id' is missing"]);
    });

    it('marks a variable the operation does not declare', async () => {
        drawGraphqlEditor({ query: ID_QUERY, variables: '{ "id": "1", "other": 2 }' });

        await expectMarks(["property 'other' is not declared"]);
    });

    it('marks nothing when the text gives every variable the operation asks for', async () => {
        drawGraphqlEditor({ query: ID_QUERY, variables: '{ "id": "1" }' });

        await expectMarks([]);
    });

    it('marks a value of the wrong type once the schema of the server says which it is', async () => {
        drawGraphqlEditor(
            { query: FIRST_QUERY, variables: '{ "first": "ten" }' },
            { facts: FACTS },
        );

        await waitFor(async () => {
            expect((await editorAt(1)).marks()).toEqual([expect.stringMatching(/integer/u)]);
        });
    });

    it('leaves the type of a value alone while no schema says which it is', async () => {
        drawGraphqlEditor({ query: FIRST_QUERY, variables: '{ "first": "ten", "other": 1 }' });

        // The text is checked, so the one mark is the stranger: the string for an Int is not one.
        await expectMarks(["property 'other' is not declared"]);
    });

    it.each([
        ['bare', '{ "first": {{count}}, "second": "x" }'],
        ['between quotes', '{ "first": "{{count}}", "second": "x" }'],
    ])('lets a template stand for a value, written %s', async (_way, variables) => {
        drawGraphqlEditor({ query: PAIR_QUERY, variables }, { facts: FACTS });

        // The wrong `second` is marked only once the types are known: it is the one mark left.
        await waitFor(async () => {
            expect((await editorAt(1)).marks()).toEqual([expect.stringMatching(/integer/u)]);
        });
    });

    it('still asks a text that holds a template for the variables the operation requires', async () => {
        drawGraphqlEditor({
            operationName: 'B',
            query: TWO_QUERY,
            variables: '{ "id": "{{who}}" }',
        });

        // The template stands for its value even under a name nobody declared: the send sees that
        // one. What the text leaves out is not a value, so the missing `name` is marked.
        await expectMarks([NAME_MISSING]);
    });

    it('checks the operation the caret moved into, and marks again for it', async () => {
        drawGraphqlEditor({ operationName: 'A', query: TWO_QUERY, variables: '{ "id": "1" }' });
        await expectMarks([]);

        (await editorAt(0)).click(TWO_QUERY.indexOf('b }'));

        await expectMarks(B_MARKS);
    });

    it('marks nothing where no operation declares variables', async () => {
        drawGraphqlEditor({ query: '{ a }', variables: '{ "id": 1 }' });

        await expectMarks([]);
    });
});
