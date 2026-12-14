import { describe, expect, it } from 'vitest';

import {
    CONTENT_TYPES,
    payloadTypeOfContent,
} from '../../../src/asyncapi/document/content-types.js';

describe('payloadTypeOfContent', () => {
    it('reads an octet stream as binary and plain text as text', () => {
        expect(payloadTypeOfContent('application/octet-stream')).toBe('binary');
        expect(payloadTypeOfContent('text/plain')).toBe('text');
    });

    it('reads any other text, with its parameters and in any case, as text', () => {
        expect(payloadTypeOfContent('text/csv')).toBe('text');
        expect(payloadTypeOfContent('Text/Plain; charset=utf-8')).toBe('text');
    });

    it('reads as JSON what it does not know, and what the document does not say', () => {
        expect(payloadTypeOfContent('application/json')).toBe('json');
        expect(payloadTypeOfContent('application/xml')).toBe('json');
        expect(payloadTypeOfContent('constructor')).toBe('json');
        expect(payloadTypeOfContent(undefined)).toBe('json');
    });

    it('answers with every way of reading a payload the content type that says it', () => {
        expect(
            Object.entries(CONTENT_TYPES).map(([type, content]) => [
                type,
                payloadTypeOfContent(content),
            ]),
        ).toEqual([
            ['json', 'json'],
            ['text', 'text'],
            ['binary', 'binary'],
        ]);
    });
});
