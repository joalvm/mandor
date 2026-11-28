import type { SchemaDialect } from './schema-keywords.js';

/** The URI a document names in its `$schema` to be read in a dialect, and the dialect it names. */
export const DIALECT_URIS: readonly { dialect: SchemaDialect; uri: string }[] = [
    { dialect: '2020-12', uri: 'https://json-schema.org/draft/2020-12/schema' },
    { dialect: 'draft-07', uri: 'http://json-schema.org/draft-07/schema#' },
];

/** The primitive types of the `type` keyword, the same seven in both dialects. */
export const INSTANCE_TYPES: readonly string[] = [
    'array',
    'boolean',
    'integer',
    'null',
    'number',
    'object',
    'string',
];

/** The formats draft-07 defines, each standing on the RFC its words cite. */
const DRAFT_07_FORMATS: readonly string[] = [
    'date-time',
    'date',
    'time',
    'email',
    'idn-email',
    'hostname',
    'idn-hostname',
    'ipv4',
    'ipv6',
    'uri',
    'uri-reference',
    'iri',
    'iri-reference',
    'uri-template',
    'json-pointer',
    'relative-json-pointer',
    'regex',
];

/** The formats of each dialect: 2020-12 adds `duration` and `uuid` to those of draft-07. */
export const FORMATS: Readonly<Record<SchemaDialect, readonly string[]>> = {
    '2020-12': [...DRAFT_07_FORMATS, 'duration', 'uuid'],
    'draft-07': DRAFT_07_FORMATS,
};

/** The encodings `contentEncoding` names: those of RFC 2045 and of RFC 4648. */
export const ENCODINGS: readonly string[] = [
    '7bit',
    '8bit',
    'binary',
    'quoted-printable',
    'base16',
    'base32',
    'base32hex',
    'base64',
    'base64url',
];

/** The media types a payload is most often carried in, offered for `contentMediaType`. */
export const MEDIA_TYPES: readonly string[] = [
    'application/json',
    'application/xml',
    'application/x-www-form-urlencoded',
    'application/octet-stream',
    'application/pdf',
    'application/jwt',
    'multipart/form-data',
    'text/plain',
    'text/html',
    'text/csv',
    'image/png',
    'image/jpeg',
    'image/svg+xml',
];

/** The vocabularies of 2020-12, by the URI `$vocabulary` names them with. */
export const VOCABULARY_URIS: readonly string[] = [
    'core',
    'applicator',
    'unevaluated',
    'validation',
    'meta-data',
    'format-annotation',
    'format-assertion',
    'content',
].map((name) => `https://json-schema.org/draft/2020-12/vocab/${name}`);
