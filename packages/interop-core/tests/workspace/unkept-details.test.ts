import { describe, expect, it } from 'vitest';

import { detailLossesOf, type LostDetails } from '../../src/workspace/unkept-details.js';

const EVERYTHING: LostDetails = {
    authCookie: 'authDetailsDropped',
    authPlace: 'authDetailsDropped',
    authPrefix: 'authDetailsDropped',
    cookieSameSite: 'exampleDetailsDropped',
    exampleAuth: 'exampleDetailsDropped',
    exampleSettings: 'exampleDetailsDropped',
    graphqlSchema: 'graphqlSchemaDropped',
    lineDescription: 'lineDetailsDropped',
    lineMeta: 'lineDetailsDropped',
    lineRequired: 'lineDetailsDropped',
    lineSchema: 'schemasDropped',
    operationName: 'operationNameDropped',
};

const ONLY_MARKS = { key: 'a', value: '1', enabled: true };

describe('the details of a request a format may lose', () => {
    it('says nothing of a request with none of them', () => {
        const plain = { query: [ONLY_MARKS], headers: [], body: { type: 'json', content: '{}' } };

        expect(detailLossesOf(plain, EVERYTHING)).toEqual([]);
        expect(detailLossesOf({}, EVERYTHING)).toEqual([]);
    });

    it('says nothing when the format names nothing, whatever the request holds', () => {
        const held = { query: [{ ...ONLY_MARKS, description: 'x', required: true, schema: '{}' }] };

        expect(detailLossesOf(held, {})).toEqual([]);
    });

    it.each([
        ['description', { description: 'Qué es' }, 'lineDetailsDropped'],
        ['required', { required: false }, 'lineDetailsDropped'],
        ['meta', { meta: { type: 'string' } }, 'lineDetailsDropped'],
        ['schema', { schema: '{"type":"string"}' }, 'schemasDropped'],
    ])('tells a row of any table that holds its %s', (_name, extra, loss) => {
        const row = { ...ONLY_MARKS, ...extra };
        const places = [
            { query: [row] },
            { headers: [row] },
            { pathParams: [row] },
            { body: { type: 'urlencoded', fields: [row] } },
            { body: { type: 'form', fields: [{ ...row, kind: 'text' }] } },
        ];

        expect(places.map((place) => detailLossesOf(place, EVERYTHING))).toEqual(
            places.map(() => [loss]),
        );
    });

    it('does not take a blank description or a blank schema for held', () => {
        const row = { ...ONLY_MARKS, description: '', schema: '' };

        expect(detailLossesOf({ query: [row] }, EVERYTHING)).toEqual([]);
    });

    it('tells the prefix of an auth, and a place where no format sends a key', () => {
        expect(detailLossesOf({ auth: { type: 'bearer', prefix: 'Token' } }, EVERYTHING)).toEqual([
            'authDetailsDropped',
        ]);

        for (const place of ['cookie', 'subprotocol']) {
            expect(detailLossesOf({ auth: { type: 'apikey', in: place } }, EVERYTHING)).toEqual([
                'authDetailsDropped',
            ]);
        }

        for (const place of ['header', 'query']) {
            expect(detailLossesOf({ auth: { type: 'apikey', in: place } }, EVERYTHING)).toEqual([]);
        }
    });

    it('tells a place a format has no word for apart from the others', () => {
        const onlySubprotocol: LostDetails = { authPlace: 'authDetailsDropped' };
        const onlyCookie: LostDetails = { authCookie: 'authDetailsDropped' };
        const cookie = { auth: { type: 'apikey', in: 'cookie' } };
        const subprotocol = { auth: { type: 'apikey', in: 'subprotocol' } };

        expect(detailLossesOf(cookie, onlySubprotocol)).toEqual([]);
        expect(detailLossesOf(subprotocol, onlySubprotocol)).toEqual(['authDetailsDropped']);
        expect(detailLossesOf(cookie, onlyCookie)).toEqual(['authDetailsDropped']);
        expect(detailLossesOf(subprotocol, onlyCookie)).toEqual([]);
    });

    it('tells a path variable that has a description or is switched off, in the request or an example', () => {
        const lost: LostDetails = {
            pathParamDescription: 'pathParamDetailsDropped',
            pathParamOff: 'pathParamDetailsDropped',
        };
        const described = { pathParams: [{ ...ONLY_MARKS, description: 'Qué es' }] };
        const off = { pathParams: [{ ...ONLY_MARKS, enabled: false }] };

        expect(detailLossesOf(described, lost)).toEqual(['pathParamDetailsDropped']);
        expect(detailLossesOf(off, lost)).toEqual(['pathParamDetailsDropped']);
        expect(detailLossesOf({ examples: [{ request: off }] }, lost)).toEqual([
            'pathParamDetailsDropped',
        ]);
        expect(detailLossesOf({ pathParams: [ONLY_MARKS] }, lost)).toEqual([]);
        expect(detailLossesOf({ query: [{ ...ONLY_MARKS, enabled: false }] }, lost)).toEqual([]);
        expect(detailLossesOf(described, {})).toEqual([]);
    });

    it('tells the name of the operation and the schema of a GraphQL request', () => {
        const graphql = { query: '{ a }', variables: '', operationName: 'Pide' };

        expect(detailLossesOf({ graphql }, EVERYTHING)).toEqual(['operationNameDropped']);
        expect(detailLossesOf({ graphql: { ...graphql, operationName: '' } }, EVERYTHING)).toEqual(
            [],
        );
        expect(detailLossesOf({ schema: 'tienda' }, EVERYTHING)).toEqual(['graphqlSchemaDropped']);
    });

    it('tells an example that changes the auth of the request, and not one that leaves it', () => {
        const onlyAuth: LostDetails = { exampleAuth: 'exampleDetailsDropped' };
        const changes = { examples: [{ request: { auth: { type: 'digest' } } }] };

        expect(detailLossesOf(changes, onlyAuth)).toEqual(['exampleDetailsDropped']);
        expect(detailLossesOf({ auth: { type: 'digest' } }, onlyAuth)).toEqual([]);
        expect(detailLossesOf({ examples: [{ request: {} }] }, onlyAuth)).toEqual([]);
    });

    it('tells a cookie that says its site, and an example that changes the settings', () => {
        const cookie = { name: 'a', value: '1' };

        expect(
            detailLossesOf(
                { examples: [{ cookies: [{ ...cookie, sameSite: 'lax' }] }] },
                EVERYTHING,
            ),
        ).toEqual(['exampleDetailsDropped']);
        expect(detailLossesOf({ examples: [{ cookies: [cookie] }] }, EVERYTHING)).toEqual([]);
        expect(
            detailLossesOf({ examples: [{ request: { settings: { timeoutMs: 1 } } }] }, EVERYTHING),
        ).toEqual(['exampleDetailsDropped']);
        expect(detailLossesOf({ examples: [{ request: { settings: {} } }] }, EVERYTHING)).toEqual(
            [],
        );
    });

    it('reads what an example changes of the request as it reads the request', () => {
        const change = {
            query: [{ ...ONLY_MARKS, meta: { type: 'string' } }],
            auth: { type: 'bearer', prefix: 'Token' },
            graphql: { query: '{ a }', variables: '', operationName: 'Pide' },
        };

        expect(detailLossesOf({ examples: [{ request: change }] }, EVERYTHING)).toEqual([
            'authDetailsDropped',
            'exampleDetailsDropped',
            'lineDetailsDropped',
            'operationNameDropped',
        ]);
    });

    it('lists each detail in one order, and takes what does not read as not held', () => {
        const held = {
            auth: { type: 'bearer', prefix: 'Token' },
            query: [{ ...ONLY_MARKS, required: true }, 'torcida'],
            examples: ['torcido', { cookies: 'x', request: 3 }],
            body: 3,
            settings: 3,
        };

        expect(detailLossesOf(held, EVERYTHING)).toEqual([
            'authDetailsDropped',
            'lineDetailsDropped',
        ]);
    });
});
