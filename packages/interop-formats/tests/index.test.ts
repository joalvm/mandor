import { describe, expect, it } from 'vitest';

import {
    asyncapiFormat,
    brunoFormat,
    harFormat,
    insomniaFormat,
    mandorProblems,
    MandorParseError,
    openapiFormat,
    parseMandorDocument,
    postmanFormat,
    rootAsToday,
} from '../src/index.js';

describe('the barrel of interop-formats', () => {
    it('states every format the package writes under the id its callers know it by', () => {
        expect(
            [
                openapiFormat,
                asyncapiFormat,
                postmanFormat,
                insomniaFormat,
                brunoFormat,
                harFormat,
            ].map((format) => format.id),
        ).toEqual(['openapi', 'asyncapi', 'postman', 'insomnia', 'bruno', 'har']);
    });

    it('states how a workspace file is read and where each problem of it is, for a tool that checks one', () => {
        const text = 'mandor: workspace\nformatVersion: 2\napp: sync\nworkspace:\n    name: A\n';

        expect(parseMandorDocument(text, 'sync').workspace.name).toBe('A');
        expect(() => parseMandorDocument('app: sync\n', 'sync')).toThrow(MandorParseError);
        expect(mandorProblems(text, [{ path: ['app'], message: 'm' }])).toEqual([
            { path: 'app', message: 'm', line: 3, column: 6 },
        ]);
        expect(rootAsToday({ collections: [] })).toEqual({ collections: [] });
    });
});
