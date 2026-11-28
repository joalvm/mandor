import type { JSONPath } from 'jsonc-parser';

import {
    keywordOf,
    type KeywordFact,
    type KeywordValue,
    type SchemaDialect,
} from './schema-keywords.js';

/**
 * Where a path of a schema document lands: on a schema object, where keywords are written, or
 * inside the value of one keyword, where what is written is that keyword's own.
 */
export type SchemaPlace =
    | { kind: 'inside'; keyword: KeywordFact; rest: JSONPath; schema: JSONPath }
    | { kind: 'schema'; path: JSONPath };

/** How many segments past a keyword its value takes to reach a subschema; none, it holds none. */
type Step = (rest: JSONPath) => number | undefined;

function always(count: number): Step {
    return () => count;
}

/** The `items` of draft-07: one schema, or a tuple of them when an index follows. */
function schemaOrList(rest: JSONPath): number {
    return typeof rest[0] === 'number' ? 1 : 0;
}

/** A dependency of draft-07: a schema by its property, or the names it asks for when listed. */
function dependency(rest: JSONPath): number | undefined {
    return typeof rest[1] === 'number' ? undefined : 1;
}

const STEPS: Partial<Record<KeywordValue, Step>> = {
    dependencies: dependency,
    propertySchemas: always(1),
    schema: always(0),
    schemaList: always(1),
    schemaMap: always(1),
    schemaOrList,
};

/** What a keyword's value holds past it, read where the walk stops. */
function inside(path: JSONPath, at: number, keyword: KeywordFact): SchemaPlace {
    return { keyword, kind: 'inside', rest: path.slice(at + 1), schema: path.slice(0, at) };
}

/**
 * Walks a path from the root schema, keyword by keyword, through every value that holds
 * subschemas. A segment no keyword of the dialect names leaves the schema for data, where
 * nothing of the standard is said.
 */
export function placeOf(path: JSONPath, dialect: SchemaDialect): SchemaPlace | undefined {
    let at = 0;

    while (at < path.length) {
        const name = path[at];
        const keyword = typeof name === 'string' ? keywordOf(dialect, name) : undefined;

        if (keyword === undefined) {
            return undefined;
        }

        const step = STEPS[keyword.value]?.(path.slice(at + 1));

        if (step === undefined || at + 1 + step > path.length) {
            return inside(path, at, keyword);
        }

        at += 1 + step;
    }

    return { kind: 'schema', path };
}
