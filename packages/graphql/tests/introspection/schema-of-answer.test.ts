import { buildSchema, getIntrospectionQuery, graphqlSync } from 'graphql';
import { describe, expect, it } from 'vitest';

import { firstErrorMessage, schemaOfAnswer } from '../../src/introspection/schema-of-answer.js';

const DATA = graphqlSync({
    schema: buildSchema('type Query { ping: String }'),
    source: getIntrospectionQuery(),
}).data;

describe('the schema inside an answer to the introspection query', () => {
    it('hands over the data of an answer that holds a schema', () => {
        expect(schemaOfAnswer({ data: DATA })).toEqual({ ok: true, data: DATA });
    });

    it('says what the server said when the answer has errors and no data', () => {
        const answer = { data: null, errors: [{ message: 'Introspection is disabled' }] };

        expect(schemaOfAnswer(answer, 'HTTP 200')).toEqual({
            ok: false,
            message: 'Introspection is disabled',
        });
    });

    it('says where an answer with no data and no errors came from, when it is known', () => {
        expect(schemaOfAnswer({}, 'HTTP 502')).toEqual({
            ok: false,
            message: 'The answer has no data (HTTP 502)',
        });
        expect(schemaOfAnswer({})).toEqual({ ok: false, message: 'The answer has no data' });
    });

    it('says what is wrong with data that is not a schema', () => {
        expect(schemaOfAnswer({ data: { hello: 1 } })).toEqual({
            ok: false,
            message: 'The answer has no __schema',
        });
    });
});

describe('the first error of an answer', () => {
    it.each([undefined, [], [null], [{}], [{ message: 7 }], 'boom'])(
        'names none for %j',
        (errors) => {
            expect(firstErrorMessage(errors)).toBeUndefined();
        },
    );

    it('names the message of the first one', () => {
        expect(firstErrorMessage([{ message: 'one' }, { message: 'two' }])).toBe('one');
    });
});
