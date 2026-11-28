import { getLocation, parse, type JSONPath, type Location } from 'jsonc-parser';

import {
    filterOf,
    memberText,
    nextAfter,
    replacedAt,
    type Replaced,
    type SchemaSuggestion,
} from '../schema-assist/schema-suggestion.js';
import { maskedTemplates, templateRanges } from '../template-mask/template-mask.js';
import {
    choicesOf,
    detailOf,
    propertiesOf,
    requiredOf,
    saidOf,
    shapesOf,
    snippetText,
    valueSnippetOf,
} from './schema-facts.js';
import { readSchema, recordOf, schemasAt, valueAt, type SchemaObject } from './schema-tree.js';

/** What the schema of a body says over one of its keys, and the stretch the key spans. */
export type InstanceHover = {
    detail: string;
    from: number;
    said: string;
    title: string;
    to: number;
};

/** One reading of a body at the caret, its templates masked so a half-written body still reads. */
type Reading = {
    location: Location;
    replaced: Replaced;
    root: SchemaObject;
    text: string;
    typing: string;
};

function insideTemplate(text: string, offset: number): boolean {
    return templateRanges(text).some(({ from, to }) => from < offset && offset < to);
}

function readingAt(schemaText: string, text: string, offset: number): Reading | undefined {
    const root = readSchema(schemaText);

    if (root === undefined || insideTemplate(text, offset)) {
        return undefined;
    }

    const masked = maskedTemplates(text);
    const location = getLocation(masked, offset);
    const replaced = replacedAt(masked, offset, location.previousNode);
    const typing = masked.slice(replaced.from, replaced.to).replaceAll('"', '');

    return { location, replaced, root, text: masked, typing };
}

/** The keys the object of the body already holds, leaving out the one being typed. */
function writtenAt(reading: Reading, path: JSONPath): ReadonlySet<string> {
    const value = valueAt(parse(reading.text, [], { allowTrailingComma: true }), path);

    return new Set(Object.keys(recordOf(value)).filter((key) => key !== reading.typing));
}

/** The properties the schema declares and the object does not hold yet, the required first. */
function propertySuggestions(reading: Reading): SchemaSuggestion[] {
    const { location, replaced, root, text } = reading;
    const path = location.path.slice(0, -1);
    const schemas = schemasAt(root, path);
    const written = writtenAt(reading, path);
    const required = requiredOf(schemas);
    const next = nextAfter(text, replaced.to);

    return propertiesOf(schemas)
        .filter((name) => !written.has(name))
        .map((name, index): SchemaSuggestion => {
            const property = schemasAt(root, [...path, name]);

            return {
                detail: detailOf(property),
                filter: filterOf(name, replaced),
                from: replaced.from,
                insert: memberText(snippetText(name), valueSnippetOf(property), next),
                kind: 'property',
                label: name,
                retrigger: choicesOf(property).length > 0 && next !== ':',
                said: saidOf(property),
                sort: `${required.has(name) ? '0' : '1'}${String(index).padStart(4, '0')}`,
                to: replaced.to,
            };
        });
}

/** The values the schema names for the value at the caret, or the shapes its types take. */
function valueSuggestions(reading: Reading): SchemaSuggestion[] {
    const { location, replaced, root } = reading;
    const schemas = schemasAt(root, location.path);
    const said = saidOf(schemas);
    const choices = choicesOf(schemas).map((choice) => ({
        insert: snippetText(choice),
        label: choice,
    }));
    const offered = choices.length > 0 ? choices : shapesOf(schemas);

    return offered.map(({ insert, label }, index): SchemaSuggestion => ({
        detail: detailOf(schemas),
        filter: label,
        from: replaced.from,
        insert,
        kind: 'value',
        label,
        retrigger: false,
        said,
        sort: String(index).padStart(4, '0'),
        to: replaced.to,
    }));
}

/**
 * What the schema of a body offers where the caret is: the properties an object still lacks,
 * the required first, and the values a value can take. A template is a value of its own, so
 * nothing is offered inside one, and the body reads around it, bare or quoted.
 */
export function instanceSuggestionsAt(
    schemaText: string,
    text: string,
    offset: number,
): SchemaSuggestion[] {
    const reading = readingAt(schemaText, text, offset);

    if (reading === undefined) {
        return [];
    }

    return reading.location.isAtPropertyKey
        ? propertySuggestions(reading)
        : valueSuggestions(reading);
}

/** What the schema of a body says over the key under the pointer, or nothing it describes. */
export function instanceHoverAt(
    schemaText: string,
    text: string,
    offset: number,
): InstanceHover | undefined {
    const reading = readingAt(schemaText, text, offset);
    const key = reading?.location.previousNode;

    if (reading === undefined || key === undefined || !reading.location.isAtPropertyKey) {
        return undefined;
    }

    const schemas = schemasAt(reading.root, reading.location.path);

    if (schemas.length === 0) {
        return undefined;
    }

    return {
        detail: detailOf(schemas),
        from: key.offset,
        said: saidOf(schemas),
        title: String(reading.location.path.at(-1)),
        to: key.offset + key.length,
    };
}
