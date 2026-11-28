import { getLocation, type Location } from 'jsonc-parser';

import { detailOf, keywordSuggestions } from './keyword-suggestions.js';
import { memberSuggestions } from './member-suggestions.js';
import { objectAt, readSchemaDocument, type SchemaDocument } from './schema-document.js';
import { keywordOf, type KeywordValue, type SchemaDialect } from './schema-keywords.js';
import { placeOf } from './schema-place.js';
import {
    replacedAt,
    type Replaced,
    type SchemaDoc,
    type SchemaSuggestion,
} from './schema-suggestion.js';
import { DIALECT_URIS, ENCODINGS, FORMATS, INSTANCE_TYPES } from './schema-values.js';
import { valueSuggestions } from './value-suggestions.js';

/** What the schema editor says about the word under the pointer, and the stretch it spans. */
export type SchemaHover = {
    detail?: string;
    doc: SchemaDoc;
    from: number;
    title: string;
    to: number;
};

/** One reading of the text at the caret, shared by what is suggested and what is said. */
type Reading = {
    document: SchemaDocument;
    location: Location;
    replaced: Replaced;
    text: string;
    typing: string;
};

function readingAt(text: string, offset: number): Reading {
    const location = getLocation(text, offset);
    const replaced = replacedAt(text, offset, location.previousNode);
    const typing = text.slice(replaced.from, replaced.to).replaceAll('"', '');

    return { document: readSchemaDocument(text), location, replaced, text, typing };
}

/** What a key at the caret can be: a keyword in a schema, or a key of a keyword's map. */
function keySuggestions(reading: Reading): SchemaSuggestion[] {
    const { document, location } = reading;
    const place = placeOf(location.path.slice(0, -1), document.dialect);

    if (place?.kind === 'schema') {
        return keywordSuggestions({
            ...reading,
            dialect: document.dialect,
            schema: objectAt(document, place.path),
        });
    }

    if (place?.kind !== 'inside' || place.rest.length > 0) {
        return [];
    }

    return memberSuggestions({
        ...reading,
        keyword: place.keyword,
        schema: objectAt(document, place.schema),
    });
}

/**
 * Everything the standard and the document offer where the caret of a schema document is: the
 * keywords a schema object can still take, ranked by what it is about; the values of a keyword
 * that has a closed set of them; the references, anchors and property names the document itself
 * holds. Data — an `enum`, a `default`, an `examples` — is the writer's, and nothing is offered.
 */
export function schemaSuggestionsAt(text: string, offset: number): SchemaSuggestion[] {
    const reading = readingAt(text, offset);

    if (reading.location.isAtPropertyKey) {
        return keySuggestions(reading);
    }

    const { document, location } = reading;
    const place = placeOf(location.path, document.dialect);

    if (place?.kind !== 'inside') {
        return [];
    }

    return valueSuggestions({
        ...reading,
        keyword: place.keyword,
        rest: place.rest,
        schema: objectAt(document, place.schema),
    });
}

/** The doc of a value of the standard, read from the closed set of its keyword. */
type ValueDoc = (value: string, dialect: SchemaDialect) => SchemaDoc | undefined;

function among(
    group: SchemaDoc['group'],
    values: (dialect: SchemaDialect) => readonly string[],
): ValueDoc {
    return (value, dialect) =>
        values(dialect).includes(value) ? { group, name: value } : undefined;
}

/** A dialect named by its URI, with or without the empty fragment draft-07 writes. */
function dialectDoc(value: string): SchemaDoc | undefined {
    const bare = value.replace(/#$/, '');
    const found = DIALECT_URIS.find(({ uri }) => uri.replace(/#$/, '') === bare);

    return found === undefined ? undefined : { group: 'dialect', name: found.dialect };
}

const VALUE_DOCS: Partial<Record<KeywordValue, ValueDoc>> = {
    dialect: dialectDoc,
    encoding: among('encoding', () => ENCODINGS),
    format: among('format', (dialect) => FORMATS[dialect]),
    type: among('type', () => INSTANCE_TYPES),
};

/** What is said over a keyword of a schema object, or nothing over a key of the writer's own. */
function keywordHover(reading: Reading): SchemaHover | undefined {
    const { document, location, replaced } = reading;
    const place = placeOf(location.path.slice(0, -1), document.dialect);
    const keyword = keywordOf(document.dialect, reading.typing);

    if (place?.kind !== 'schema' || keyword === undefined) {
        return undefined;
    }

    return {
        detail: detailOf(keyword),
        doc: { group: 'keyword', name: keyword.doc },
        from: replaced.from,
        title: keyword.name,
        to: replaced.to,
    };
}

/** What is said over a value of the standard: a type, a format, an encoding, a dialect. */
function valueHover(reading: Reading): SchemaHover | undefined {
    const { document, location, replaced } = reading;
    const place = placeOf(location.path, document.dialect);

    if (place?.kind !== 'inside') {
        return undefined;
    }

    const doc = VALUE_DOCS[place.keyword.value]?.(reading.typing, document.dialect);

    return doc === undefined
        ? undefined
        : { doc, from: replaced.from, title: reading.typing, to: replaced.to };
}

/** What the schema editor says about the word of the standard under the pointer, if it is one. */
export function schemaHoverAt(text: string, offset: number): SchemaHover | undefined {
    const reading = readingAt(text, offset);

    if (!reading.replaced.quoted) {
        return undefined;
    }

    return reading.location.isAtPropertyKey ? keywordHover(reading) : valueHover(reading);
}
