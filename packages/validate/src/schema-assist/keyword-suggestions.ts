import type { Node } from 'jsonc-parser';

import { declaredTypes, keysOf } from './schema-document.js';
import {
    keywordOf,
    keywordsOf,
    type InstanceType,
    type KeywordFact,
    type KeywordValue,
    type SchemaDialect,
} from './schema-keywords.js';
import { filterOf, nextAfter, type Replaced, type SchemaSuggestion } from './schema-suggestion.js';

/** What is written after the colon of each kind of keyword, with the places to fill. */
export const SNIPPETS: Readonly<Record<KeywordValue, string>> = {
    anchor: '"$1"',
    any: '$1',
    count: '${1:0}',
    dependencies: '{$1}',
    dialect: '"$1"',
    dynamicReference: '"$1"',
    encoding: '"$1"',
    flag: '${1|true,false|}',
    format: '"$1"',
    list: '[$1]',
    media: '"$1"',
    names: '["$1"]',
    namesMap: '{$1}',
    number: '${1:0}',
    pattern: '"$1"',
    positive: '${1:1}',
    propertySchemas: '{$1}',
    reference: '"$1"',
    schema: '{$1}',
    schemaList: '[{$1}]',
    schemaMap: '{$1}',
    schemaOrList: '{$1}',
    text: '"$1"',
    type: '"$1"',
    uri: '"$1"',
    vocabularies: '{$1}',
};

/** The kinds whose value has its own choices: the list opens again once the keyword is in. */
const RETRIGGERS: ReadonlySet<KeywordValue> = new Set([
    'dialect',
    'dynamicReference',
    'encoding',
    'format',
    'media',
    'names',
    'reference',
    'type',
]);

/** One schema object as the keywords read it: its dialect, what is written, the caret's key. */
export type KeywordSpot = {
    dialect: SchemaDialect;
    replaced: Replaced;
    schema: Node | undefined;
    text: string;
    typing: string;
};

/**
 * The instance types a schema is about: those its `type` names, or, with none named, those its
 * written keywords only apply to — a `minLength` already says the schema is about strings.
 */
function typesOf(spot: KeywordSpot, written: readonly string[]): ReadonlySet<InstanceType> {
    const declared = declaredTypes(spot.schema);

    if (declared.length > 0) {
        return new Set(declared);
    }

    return new Set(written.flatMap((name) => keywordOf(spot.dialect, name)?.applies ?? []));
}

/** Keywords for the types the schema is about first, then those of any instance, then the rest. */
function rankOf(fact: KeywordFact, types: ReadonlySet<InstanceType>): number {
    if (fact.applies.some((kind) => types.has(kind))) {
        return 0;
    }

    return fact.applies.length === 0 ? 1 : 2;
}

/** The vocabulary of a keyword and the instance types it reads, said under its name. */
export function detailOf(fact: KeywordFact): string {
    return fact.applies.length === 0
        ? fact.vocabulary
        : `${fact.vocabulary} · ${fact.applies.join(' | ')}`;
}

/** The written form of a keyword: the key alone before a colon, else key, value and comma. */
function insertOf(fact: KeywordFact, next: string): string {
    if (next === ':') {
        return `"${fact.name}"`;
    }

    return `"${fact.name}": ${SNIPPETS[fact.value]}${next === '"' ? ',' : ''}`;
}

/** The keywords a schema object can still take, ranked by what the schema is about. */
export function keywordSuggestions(spot: KeywordSpot): SchemaSuggestion[] {
    const written = keysOf(spot.schema).filter((name) => name !== spot.typing);
    const present = new Set(written);
    const types = typesOf(spot, written);
    const next = nextAfter(spot.text, spot.replaced.to);

    return keywordsOf(spot.dialect)
        .filter((fact) => !present.has(fact.name))
        .map((fact, index) => ({
            detail: detailOf(fact),
            doc: { group: 'keyword', name: fact.doc },
            filter: filterOf(fact.name, spot.replaced),
            from: spot.replaced.from,
            insert: insertOf(fact, next),
            kind: 'keyword',
            label: fact.name,
            retrigger: next !== ':' && RETRIGGERS.has(fact.value),
            sort: `${String(rankOf(fact, types))}${String(index).padStart(3, '0')}`,
            to: spot.replaced.to,
        }));
}
