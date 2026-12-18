import { describe, expect, it } from 'vitest';

import { APP_IMPORTS, writtenFormatIds, writtenFormats } from '../../../src/import/app-imports.js';

function collectionLabels(app: keyof typeof APP_IMPORTS): string[] {
    return APP_IMPORTS[app].formats
        .filter((format) => format.scopes.includes('collection'))
        .map((format) => format.label);
}

describe('what an import into each app reads and keeps', () => {
    it('reads into Request the documents of HTTP, and keeps only requests', () => {
        expect(collectionLabels('request')).toEqual([
            'OpenAPI',
            'Postman',
            'Insomnia',
            'Bruno',
            'HAR',
        ]);
        expect(APP_IMPORTS.request.stores).toEqual(['request']);
    });

    /** Insomnia and Bruno carry WebSocket requests only inside a whole workspace. */
    it('reads into Realtime AsyncAPI as a collection, and keeps messages and connections', () => {
        expect(collectionLabels('realtime')).toEqual(['AsyncAPI']);
        expect(APP_IMPORTS.realtime.stores).toEqual(['message', 'connection']);
    });
});

describe('what an app writes of a workspace', () => {
    it('is the formats of its list that have a file, in the order the app asks them', () => {
        expect(writtenFormats('request').map(({ id }) => id)).toEqual([
            'openapi',
            'postman',
            'insomnia',
            'bruno',
            'mandor',
        ]);
        expect(writtenFormats('realtime').map(({ id }) => id)).toEqual([
            'asyncapi',
            'insomnia',
            'bruno',
            'mandor',
        ]);
    });

    it('leaves out a format that only reads, as HAR does', () => {
        expect(writtenFormats('request').map(({ id }) => id)).not.toContain('har');
        expect(writtenFormatIds()).not.toContain('har');
    });

    it('names each format of either app once', () => {
        expect(writtenFormatIds()).toEqual([
            'openapi',
            'postman',
            'insomnia',
            'bruno',
            'mandor',
            'asyncapi',
        ]);
    });
});
