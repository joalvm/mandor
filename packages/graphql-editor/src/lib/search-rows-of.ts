import type { FieldMatch, SchemaSearch } from '@mandor/graphql';

import type { DocsPage } from './live-pages-of.js';

/** One line of the results of a search, in the order they are listed and walked. */
export type SearchRow = {
    key: string;
    /** What the line reads, the way GraphiQL writes it. */
    label: string;
    /** Not a field of the type on screen: listed under «Other results». */
    other: boolean;
    /** The page the line opens: a type, or the field a field or an argument belongs to. */
    opens: DocsPage;
};

function fieldLabel(match: FieldMatch): string {
    const { argument } = match;

    return argument === undefined
        ? match.field
        : `${match.field}(${argument.name}: ${argument.typeLabel})`;
}

function fieldPage({ type, field }: FieldMatch): DocsPage {
    return { type, field };
}

function withinRow(match: FieldMatch): SearchRow {
    const label = fieldLabel(match);

    return { key: `within:${label}`, label, other: false, opens: fieldPage(match) };
}

function typeRow(type: string): SearchRow {
    return { key: `type:${type}`, label: type, other: true, opens: { type } };
}

function fieldRow(match: FieldMatch): SearchRow {
    const label = `${match.type}.${fieldLabel(match)}`;

    return { key: `field:${label}`, label, other: true, opens: fieldPage(match) };
}

/** The results of a search as one list: the type on screen first, then types, then fields. */
export function searchRowsOf(search: SchemaSearch): SearchRow[] {
    return [
        ...search.within.map(withinRow),
        ...search.types.map(typeRow),
        ...search.fields.map(fieldRow),
    ];
}
