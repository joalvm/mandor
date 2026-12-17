import { documentYamlOf } from '@mandor/interop-core';
import { describe, expect, it } from 'vitest';

import { parseOpenapiDocument } from '../../../src/openapi/document/parse-openapi-document.js';
import { irToDocument } from '../../../src/openapi/export/interop-to-document.js';
import { documentToInterop } from '../../../src/openapi/import/document-to-interop.js';
import { documentOf, httpOf, operationOf } from '../support/paths-document.js';

const BODY = '{"text":"gatos"}';

function searchDocument() {
    return documentOf({
        channels: [{ name: '/search', address: '/search', extras: {} }],
        operations: [
            operationOf({
                name: 'busca',
                channel: '/search',
                http: httpOf({
                    method: 'QUERY',
                    path: '/search',
                    requestBody: { contentType: 'application/json', value: BODY, required: true },
                }),
            }),
        ],
    });
}

describe('a QUERY through the document that carries it', () => {
    it('writes a 3.2.0 document that the parser validates', async () => {
        const text = documentYamlOf(irToDocument(searchDocument()));

        expect(text).toContain('openapi: 3.2.0');
        expect(text).toContain('query:');
        await expect(parseOpenapiDocument(text)).resolves.toBeTruthy();
    });

    it('reads again as the same method, body and content type', async () => {
        const text = documentYamlOf(irToDocument(searchDocument()));
        const back = await documentToInterop(text);
        const http = back.operations[0]?.http;

        expect(back.operations).toHaveLength(1);
        expect(http?.method).toBe('QUERY');
        expect(http?.path).toBe('/search');
        expect(http?.requestBody?.contentType).toBe('application/json');
        expect(JSON.parse(http?.requestBody?.value ?? '')).toEqual(JSON.parse(BODY));
    });

    it('is rewritten as the same document after a second turn', async () => {
        const first = documentYamlOf(irToDocument(searchDocument()));
        const second = documentYamlOf(irToDocument(await documentToInterop(first)));

        expect(second).toBe(first);
    });
});
