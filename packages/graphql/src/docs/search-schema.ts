import {
    isInputObjectType,
    isInterfaceType,
    isObjectType,
    type GraphQLField,
    type GraphQLInputField,
    type GraphQLNamedType,
    type GraphQLSchema,
} from 'graphql';

/** A field a search found; an argument when it is the argument that matched, in its place. */
export type FieldMatch = {
    type: string;
    field: string;
    argument?: { name: string; typeLabel: string };
};

/** What a search found, the way GraphiQL lists it. */
export type SchemaSearch = {
    /** Fields of the type on screen, listed first. */
    within: FieldMatch[];
    types: string[];
    /** Fields of every other type. */
    fields: FieldMatch[];
};

type Found = { kind: 'type'; type: string } | { kind: 'field'; match: FieldMatch };

/** Exact, prefix and substring matches, better first; a search lists no more than this. */
type Buckets = readonly [Found[], Found[], Found[]];

const LIMIT = 100;

/** Exact, then prefix, then substring; no text matches every name exactly. */
function rankOf(name: string, text: string): number {
    const lower = name.toLowerCase();

    if (text === '' || lower === text) {
        return 0;
    }

    if (lower.startsWith(text)) {
        return 1;
    }

    return lower.includes(text) ? 2 : Number.POSITIVE_INFINITY;
}

function add(buckets: Buckets, rank: number, found: Found): void {
    const bucket = buckets[rank];

    if (bucket !== undefined && bucket.length < LIMIT) {
        bucket.push(found);
    }
}

function fieldsOf(type: GraphQLNamedType): (GraphQLField<unknown, unknown> | GraphQLInputField)[] {
    if (isInputObjectType(type)) {
        return Object.values(type.getFields());
    }

    return isObjectType(type) || isInterfaceType(type) ? Object.values(type.getFields()) : [];
}

/** An argument that matches better than its field is listed in the field's place. */
function addField(
    buckets: Buckets,
    text: string,
    type: GraphQLNamedType,
    field: GraphQLField<unknown, unknown> | GraphQLInputField,
): void {
    const fieldRank = rankOf(field.name, text);
    const args = fieldRank > 0 && 'args' in field ? field.args : [];
    const better = args.filter((argument) => rankOf(argument.name, text) < fieldRank);

    for (const argument of better) {
        add(buckets, rankOf(argument.name, text), {
            kind: 'field',
            match: {
                type: type.name,
                field: field.name,
                argument: { name: argument.name, typeLabel: String(argument.type) },
            },
        });
    }

    if (better.length === 0) {
        add(buckets, fieldRank, { kind: 'field', match: { type: type.name, field: field.name } });
    }
}

function addFields(buckets: Buckets, text: string, type: GraphQLNamedType): void {
    for (const field of fieldsOf(type)) {
        addField(buckets, text, type, field);
    }
}

function split(found: readonly Found[], current: string | undefined): SchemaSearch {
    const search: SchemaSearch = { within: [], types: [], fields: [] };

    for (const one of found) {
        if (one.kind === 'type') {
            search.types.push(one.type);
        } else {
            (one.match.type === current ? search.within : search.fields).push(one.match);
        }
    }

    return search;
}

/**
 * The search of GraphiQL's docs: the fields of the type on screen, then the names of the other
 * types, then their fields, `__` types of introspection included; exact names before prefixes
 * before substrings, capitals aside, and no more than a hundred.
 */
export function searchSchema(schema: GraphQLSchema, text: string, current?: string): SchemaSearch {
    const lower = text.toLowerCase();
    const buckets: Buckets = [[], [], []];
    const within = current === undefined ? undefined : (schema.getType(current) ?? undefined);
    const others = Object.values(schema.getTypeMap()).filter((type) => type !== within);

    if (within !== undefined) {
        addFields(buckets, lower, within);
    }

    for (const type of others) {
        add(buckets, rankOf(type.name, lower), { kind: 'type', type: type.name });
    }

    for (const type of others) {
        addFields(buckets, lower, type);
    }

    return split(buckets.flat().slice(0, LIMIT), within?.name);
}
