import type { JSONPath, Node } from 'jsonc-parser';

import {
    anchorsOf,
    keysOf,
    memberOf,
    referencesOf,
    stringsOf,
    type SchemaDocument,
} from './schema-document.js';
import type { KeywordFact, KeywordValue } from './schema-keywords.js';
import {
    filterOf,
    type Replaced,
    type SchemaDoc,
    type SchemaSuggestion,
    type SchemaSuggestionKind,
    snippetText,
} from './schema-suggestion.js';
import { DIALECT_URIS, ENCODINGS, FORMATS, INSTANCE_TYPES, MEDIA_TYPES } from './schema-values.js';

/** The value of one keyword the caret is in, and the schema that writes it. */
export type ValueSpot = {
    document: SchemaDocument;
    keyword: KeywordFact;
    replaced: Replaced;
    /** The segments past the keyword: an index in a list, a key and an index in a map. */
    rest: JSONPath;
    schema: Node | undefined;
    /** The text already under the caret, which a list of names does not count as written. */
    typing: string;
};

/** One choice of a value before it is placed: what it says, what it writes, what it is. */
type Offer = { doc?: SchemaDoc; insert: string; kind: SchemaSuggestionKind; label: string };

type OffersOf = (spot: ValueSpot) => Offer[];

/** A choice written as a JSON string, kept as it is inside the snippet that writes it. */
function jsonText(label: string): string {
    return snippetText(JSON.stringify(label));
}

/** Choices written as JSON strings, each said by its own words when the group has them. */
function quoted(
    labels: readonly string[],
    group?: SchemaDoc['group'],
    kind: SchemaSuggestionKind = 'value',
): Offer[] {
    return labels.map((label) => ({
        ...(group === undefined ? {} : { doc: { group, name: label } }),
        insert: jsonText(label),
        kind,
        label,
    }));
}

/** Whether the caret is the value itself, or the item of a list of them. */
function atDepth(spot: ValueSpot, depth: number): boolean {
    return spot.rest.length === depth;
}

/** The names the schema declares under `properties`, less those already written in the list. */
function namesLeft(spot: ValueSpot, listed: readonly string[], besides: string[] = []): Offer[] {
    const written = new Set([...listed.filter((name) => name !== spot.typing), ...besides]);
    const declared = keysOf(memberOf(spot.schema, 'properties'));

    return quoted(
        declared.filter((name) => !written.has(name)),
        undefined,
        'property',
    );
}

/** The names a `required` lists, offered from the declared properties it does not list yet. */
function requiredNames(spot: ValueSpot): Offer[] {
    if (!atDepth(spot, 1)) {
        return [];
    }

    return namesLeft(spot, stringsOf(memberOf(spot.schema, spot.keyword.name)));
}

/** The names one property of a map asks for, never the property itself. */
function dependentNames(spot: ValueSpot): Offer[] {
    const key = spot.rest[0];

    if (!atDepth(spot, 2) || typeof key !== 'string') {
        return [];
    }

    const listed = stringsOf(memberOf(memberOf(spot.schema, spot.keyword.name), key));

    return namesLeft(spot, listed, [key]);
}

/** The types `type` names: one, or each item of a list of them not listed yet. */
function typeNames(spot: ValueSpot): Offer[] {
    if (atDepth(spot, 0)) {
        return quoted(INSTANCE_TYPES, 'type');
    }

    const listed = new Set(stringsOf(memberOf(spot.schema, 'type')));

    listed.delete(spot.typing);

    return atDepth(spot, 1)
        ? quoted(
              INSTANCE_TYPES.filter((name) => !listed.has(name)),
              'type',
          )
        : [];
}

/** A choice that only stands as the whole value of its keyword. */
function whole(offers: OffersOf): OffersOf {
    return (spot) => (atDepth(spot, 0) ? offers(spot) : []);
}

const FLAGS: Offer[] = ['true', 'false'].map((label) => ({ insert: label, kind: 'value', label }));

const OFFERS: Partial<Record<KeywordValue, OffersOf>> = {
    dependencies: dependentNames,
    dialect: whole(() =>
        DIALECT_URIS.map(({ dialect, uri }) => ({
            doc: { group: 'dialect', name: dialect },
            insert: jsonText(uri),
            kind: 'value',
            label: uri,
        })),
    ),
    dynamicReference: whole((spot) =>
        quoted(anchorsOf(spot.document, '$dynamicAnchor'), undefined, 'reference'),
    ),
    encoding: whole(() => quoted(ENCODINGS, 'encoding')),
    flag: whole(() => FLAGS),
    format: whole((spot) => quoted(FORMATS[spot.document.dialect], 'format')),
    media: whole(() => quoted(MEDIA_TYPES)),
    names: requiredNames,
    namesMap: dependentNames,
    reference: whole((spot) => quoted(referencesOf(spot.document), undefined, 'reference')),
    type: typeNames,
};

/** What the value of a keyword can be where the caret is, as the standard and the document say. */
export function valueSuggestions(spot: ValueSpot): SchemaSuggestion[] {
    const offers = OFFERS[spot.keyword.value]?.(spot) ?? [];

    return offers.map((offer, index) => ({
        ...(offer.doc === undefined ? {} : { doc: offer.doc }),
        filter: filterOf(offer.label, spot.replaced),
        from: spot.replaced.from,
        insert: offer.insert,
        kind: offer.kind,
        label: offer.label,
        retrigger: false,
        sort: String(index).padStart(3, '0'),
        to: spot.replaced.to,
    }));
}
