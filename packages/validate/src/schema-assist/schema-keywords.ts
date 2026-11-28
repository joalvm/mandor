/** The dialects a schema document is written in: 2020-12 by default, draft-07 when it says so. */
export type SchemaDialect = '2020-12' | 'draft-07';

/** The kinds of instance JSON Schema tells apart, which a keyword may apply to. */
export type InstanceType = 'array' | 'number' | 'object' | 'string';

/**
 * What the value of a keyword is, which decides what is written after its colon, what is
 * offered inside it and whether a subschema starts there.
 */
export type KeywordValue =
    | 'any'
    | 'anchor'
    | 'count'
    | 'dependencies'
    | 'dialect'
    | 'dynamicReference'
    | 'encoding'
    | 'flag'
    | 'format'
    | 'list'
    | 'media'
    | 'names'
    | 'namesMap'
    | 'number'
    | 'pattern'
    | 'positive'
    | 'propertySchemas'
    | 'reference'
    | 'schema'
    | 'schemaList'
    | 'schemaMap'
    | 'schemaOrList'
    | 'text'
    | 'type'
    | 'uri'
    | 'vocabularies';

/** One keyword of a dialect: its name, its vocabulary, what it applies to and what it holds. */
export type KeywordFact = {
    /** The instance types it constrains; empty when it applies to any instance. */
    applies: readonly InstanceType[];
    /** The key of its words among the texts, when it differs from its name. */
    doc: string;
    name: string;
    value: KeywordValue;
    vocabulary: string;
};

type Row = [name: string, value: KeywordValue, applies?: readonly InstanceType[], doc?: string];

function factsOf(vocabulary: string, rows: readonly Row[]): KeywordFact[] {
    return rows.map(([name, value, applies = [], doc = name]) => ({
        applies,
        doc,
        name,
        value,
        vocabulary,
    }));
}

const ARRAY = ['array'] as const;

const NUMBER = ['number'] as const;

const OBJECT = ['object'] as const;

const STRING = ['string'] as const;

/** The words every dialect shares that say what a schema is about, not what it allows. */
const META_DATA: readonly Row[] = [
    ['title', 'text'],
    ['description', 'text'],
    ['default', 'any'],
    ['examples', 'list'],
    ['readOnly', 'flag'],
    ['writeOnly', 'flag'],
];

/** The assertions every dialect shares, by the type of instance each one reads. */
const VALIDATION: readonly Row[] = [
    ['type', 'type'],
    ['enum', 'list'],
    ['const', 'any'],
    ['multipleOf', 'positive', NUMBER],
    ['maximum', 'number', NUMBER],
    ['exclusiveMaximum', 'number', NUMBER],
    ['minimum', 'number', NUMBER],
    ['exclusiveMinimum', 'number', NUMBER],
    ['maxLength', 'count', STRING],
    ['minLength', 'count', STRING],
    ['pattern', 'pattern', STRING],
    ['maxItems', 'count', ARRAY],
    ['minItems', 'count', ARRAY],
    ['uniqueItems', 'flag', ARRAY],
    ['maxProperties', 'count', OBJECT],
    ['minProperties', 'count', OBJECT],
    ['required', 'names', OBJECT],
];

/** The applicators both dialects name alike, with the same meaning. */
const SHARED_APPLICATORS: readonly Row[] = [
    ['contains', 'schema', ARRAY],
    ['additionalProperties', 'schema', OBJECT],
    ['properties', 'propertySchemas', OBJECT],
    ['patternProperties', 'schemaMap', OBJECT],
    ['propertyNames', 'schema', OBJECT],
    ['if', 'schema'],
    ['then', 'schema'],
    ['else', 'schema'],
    ['allOf', 'schemaList'],
    ['anyOf', 'schemaList'],
    ['oneOf', 'schemaList'],
    ['not', 'schema'],
];

const DRAFT_2020_12: readonly KeywordFact[] = [
    ...factsOf('core', [
        ['$schema', 'dialect'],
        ['$id', 'uri'],
        ['$ref', 'reference'],
        ['$defs', 'schemaMap'],
        ['$anchor', 'anchor'],
        ['$dynamicAnchor', 'anchor'],
        ['$dynamicRef', 'dynamicReference'],
        ['$vocabulary', 'vocabularies'],
        ['$comment', 'text'],
    ]),
    ...factsOf('applicator', [
        ['prefixItems', 'schemaList', ARRAY],
        ['items', 'schema', ARRAY],
        ...SHARED_APPLICATORS,
        ['dependentSchemas', 'propertySchemas', OBJECT],
    ]),
    ...factsOf('unevaluated', [
        ['unevaluatedItems', 'schema', ARRAY],
        ['unevaluatedProperties', 'schema', OBJECT],
    ]),
    ...factsOf('validation', [
        ...VALIDATION,
        ['maxContains', 'count', ARRAY],
        ['minContains', 'count', ARRAY],
        ['dependentRequired', 'namesMap', OBJECT],
    ]),
    ...factsOf('format-annotation', [['format', 'format', STRING]]),
    ...factsOf('content', [
        ['contentEncoding', 'encoding', STRING],
        ['contentMediaType', 'media', STRING],
        ['contentSchema', 'schema', STRING],
    ]),
    ...factsOf('meta-data', [...META_DATA, ['deprecated', 'flag']]),
];

const DRAFT_07: readonly KeywordFact[] = [
    ...factsOf('core', [
        ['$schema', 'dialect'],
        ['$id', 'uri'],
        ['$ref', 'reference', [], '$refDraft07'],
        ['definitions', 'schemaMap'],
        ['$comment', 'text'],
    ]),
    ...factsOf('applicator', [
        ['items', 'schemaOrList', ARRAY, 'itemsDraft07'],
        ['additionalItems', 'schema', ARRAY],
        ...SHARED_APPLICATORS,
        ['dependencies', 'dependencies', OBJECT],
    ]),
    ...factsOf('validation', VALIDATION),
    ...factsOf('format', [['format', 'format', STRING]]),
    ...factsOf('content', [
        ['contentEncoding', 'encoding', STRING],
        ['contentMediaType', 'media', STRING],
    ]),
    ...factsOf('meta-data', META_DATA),
];

const KEYWORDS: Readonly<Record<SchemaDialect, readonly KeywordFact[]>> = {
    '2020-12': DRAFT_2020_12,
    'draft-07': DRAFT_07,
};

const BY_NAME: Readonly<Record<SchemaDialect, ReadonlyMap<string, KeywordFact>>> = {
    '2020-12': new Map(DRAFT_2020_12.map((fact) => [fact.name, fact])),
    'draft-07': new Map(DRAFT_07.map((fact) => [fact.name, fact])),
};

/** Every keyword of a dialect, in the order its vocabularies list them. */
export function keywordsOf(dialect: SchemaDialect): readonly KeywordFact[] {
    return KEYWORDS[dialect];
}

/** One keyword of a dialect by its name, or nothing when the dialect has no such keyword. */
export function keywordOf(dialect: SchemaDialect, name: string): KeywordFact | undefined {
    return BY_NAME[dialect].get(name);
}
