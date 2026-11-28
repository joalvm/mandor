import { recordOf, type SchemaObject } from './schema-tree.js';

/** The values a type admits by itself, with nothing else to choose from. */
const VALUES_OF_TYPE: Partial<Record<string, unknown[]>> = {
    boolean: [true, false],
    null: [null],
};

/** How a value of each type starts to be written, with the caret where it is filled. */
const SNIPPET_OF_TYPE: Partial<Record<string, string>> = {
    array: '[$1]',
    integer: '${1:0}',
    number: '${1:0}',
    object: '{$1}',
    string: '"$1"',
};

/** The empty shape a type is written with, for a value that has nothing to choose from. */
const SHAPE_OF_TYPE: Partial<Record<string, { insert: string; label: string }>> = {
    array: { insert: '[$1]', label: '[]' },
    object: { insert: '{$1}', label: '{}' },
    string: { insert: '"$1"', label: '""' },
};

function isText(value: unknown): value is string {
    return typeof value === 'string';
}

function listOf(value: unknown): unknown[] {
    if (Array.isArray(value)) {
        const items: unknown[] = value;

        return items;
    }

    return [];
}

/** A text written into a snippet as it is: its own `$`, `}` and `\` are not places to fill. */
export function snippetText(text: string): string {
    return text.replace(/[$}\\]/g, '\\$&');
}

/** The types the schemas allow, as they are written, each once. */
export function typesOf(schemas: readonly SchemaObject[]): string[] {
    const written = schemas.flatMap((schema) => [
        ...listOf(schema['type']).filter(isText),
        ...(isText(schema['type']) ? [schema['type']] : []),
    ]);

    return [...new Set(written)];
}

/** The type and format of a value, as the editor writes them beside a name. */
export function detailOf(schemas: readonly SchemaObject[]): string {
    const formats = schemas.map(({ format }) => format).filter(isText);
    const parts = [typesOf(schemas).join(' | '), ...formats.slice(0, 1)];

    return parts.filter((part) => part.length > 0).join(' · ');
}

/** What the schema says the value is: its descriptions, or its titles without one; empty. */
export function saidOf(schemas: readonly SchemaObject[]): string {
    const descriptions = schemas.map(({ description }) => description).filter(isText);
    const titles = schemas.map(({ title }) => title).filter(isText);

    return [...descriptions, ...titles].slice(0, 1).join('');
}

/** The values one schema names: `const`, `enum`, `default` and `examples`, in that order. */
function namedBy(schema: SchemaObject): unknown[] {
    return [
        ...('const' in schema ? [schema['const']] : []),
        ...listOf(schema['enum']),
        ...('default' in schema ? [schema['default']] : []),
        ...listOf(schema['examples']),
    ];
}

/** The values a writer can choose from for one value, each once, as JSON text. */
export function choicesOf(schemas: readonly SchemaObject[]): string[] {
    const named = schemas.flatMap(namedBy);
    const admitted = typesOf(schemas).flatMap((type) => VALUES_OF_TYPE[type] ?? []);

    return [...new Set([...named, ...admitted].map((value) => JSON.stringify(value)))];
}

/** How the value of a property is first written: empty where its choices come next. */
export function valueSnippetOf(schemas: readonly SchemaObject[]): string {
    if (choicesOf(schemas).length > 0) {
        return '$1';
    }

    return SNIPPET_OF_TYPE[typesOf(schemas)[0] ?? ''] ?? '$1';
}

/** The empty shapes a value can be written with, for the types it allows. */
export function shapesOf(schemas: readonly SchemaObject[]): { insert: string; label: string }[] {
    return typesOf(schemas).flatMap((type) => {
        const shape = SHAPE_OF_TYPE[type];

        return shape === undefined ? [] : [shape];
    });
}

/** The names of the properties the schemas describe, each once, in the order written. */
export function propertiesOf(schemas: readonly SchemaObject[]): string[] {
    return [...new Set(schemas.flatMap((schema) => Object.keys(recordOf(schema['properties']))))];
}

/** The names the schemas require. */
export function requiredOf(schemas: readonly SchemaObject[]): ReadonlySet<string> {
    return new Set(schemas.flatMap((schema) => listOf(schema['required'])).filter(isText));
}
