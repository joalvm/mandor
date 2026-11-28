import { describe, expect, it } from 'vitest';

import {
    DIALECT_URIS,
    ENCODINGS,
    FORMATS,
    INSTANCE_TYPES,
    VOCABULARY_URIS,
} from '../../src/schema-assist/schema-values.js';

describe('the closed sets of the standard', () => {
    it('holds the nineteen formats of 2020-12, two more than draft-07', () => {
        expect(FORMATS['2020-12']).toHaveLength(19);
        expect(FORMATS['draft-07']).toHaveLength(17);
        expect(FORMATS['2020-12']).toEqual(expect.arrayContaining(['duration', 'uuid']));
    });

    it('holds the seven types, the encodings of RFC 2045 and 4648 and both dialects', () => {
        expect(INSTANCE_TYPES).toHaveLength(7);
        expect(ENCODINGS).toEqual(expect.arrayContaining(['quoted-printable', 'base64']));
        expect(DIALECT_URIS.map(({ dialect }) => dialect)).toEqual(['2020-12', 'draft-07']);
        expect(VOCABULARY_URIS[0]).toBe('https://json-schema.org/draft/2020-12/vocab/core');
    });
});
