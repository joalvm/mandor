import { optionsOf, parseSchema, type SchemaNode } from './schema-node.js';

/** A place of the walk with every value found there, kept apart from the path that first led to it. */
type Pool = { node: SchemaNode; path: string; values: unknown[] };

/** What every target of one run shares: pools found at any path, and the problems of all of them. */
type Shared = {
    /** What a `$ref` names, by its definition; what a union or an enum is, by its text. */
    refs: Map<string, Pool>;
    unions: Map<string, Pool>;
    enums: Map<string, Pool>;
    problems: Set<string>;
};

type Walk = {
    defs: Readonly<Record<string, SchemaNode>>;
    exempt: readonly string[];
    shared: Shared;
};

/** A schema and the values that must use it up: the name is the root of every path it reports. */
export type SchemaTarget = { name: string; schema: unknown; instances: readonly unknown[] };

type Child = { node: SchemaNode; values: unknown[]; path: string };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isList(value: unknown): value is unknown[] {
    return Array.isArray(value);
}

const TYPE_TESTS: Readonly<Record<string, (value: unknown) => boolean>> = {
    string: (value) => typeof value === 'string',
    number: (value) => typeof value === 'number',
    integer: (value) => Number.isInteger(value),
    boolean: (value) => typeof value === 'boolean',
    null: (value) => value === null,
    array: isList,
    object: isRecord,
};

function typeOf(node: SchemaNode): string | undefined {
    return node.type ?? (node.properties === undefined ? undefined : 'object');
}

/** A node that says nothing about its value: `z.unknown()`. */
function isAny(node: SchemaNode): boolean {
    return Object.values(node).every((part) => part === undefined);
}

/** The required keys that tell one option of a union from another: they hold a constant or an enum. */
function discriminantsOf(node: SchemaNode): [string, SchemaNode][] {
    const required = new Set(node.required ?? []);

    return Object.entries(node.properties ?? {}).filter(
        ([key, child]) =>
            required.has(key) && (child.const !== undefined || child.enum !== undefined),
    );
}

function matches(node: SchemaNode, value: unknown): boolean {
    const options = optionsOf(node);

    if (options !== undefined) {
        return options.some((option) => matches(option, value));
    }

    if (node.const !== undefined) {
        return value === node.const;
    }

    if (node.enum !== undefined) {
        return node.enum.includes(value);
    }

    const fitsType = TYPE_TESTS[typeOf(node) ?? ''] ?? (() => true);

    return (
        fitsType(value) &&
        discriminantsOf(node).every(([key, child]) => isRecord(value) && matches(child, value[key]))
    );
}

function labelOf(option: SchemaNode, index: number): string {
    const [first] = discriminantsOf(option);

    if (first === undefined) {
        return typeOf(option) ?? `option ${String(index)}`;
    }

    return `${first[0]}=${(first[1].enum ?? [first[1].const]).join('|')}`;
}

function join(path: string, key: string): string {
    return path === '' ? key : `${path}.${key}`;
}

/** A path is exempt when it is one of the listed ones or hangs from one. */
function isExempt(exempt: readonly string[], path: string): boolean {
    return exempt.some(
        (prefix) =>
            path === prefix || ['.', '[', '{', '<'].some((edge) => path.startsWith(prefix + edge)),
    );
}

function propertiesOf(node: SchemaNode, values: unknown[], path: string): Child[] {
    const records = values.filter(isRecord);

    return Object.entries(node.properties ?? {}).map(([key, child]) => ({
        node: child,
        path: join(path, key),
        values: records.map((record) => record[key]).filter((value) => value !== undefined),
    }));
}

function elementsOf(node: SchemaNode, values: unknown[], path: string): Child[] {
    const lists = values.filter(isList);
    const items: Child[] =
        typeof node.items === 'object'
            ? [{ node: node.items, path: `${path}[]`, values: lists.flat() }]
            : [];
    const tuple = (node.prefixItems ?? []).map((child, index) => ({
        node: child,
        path: `${path}[${String(index)}]`,
        values: lists.map((list) => list[index]).filter((value) => value !== undefined),
    }));

    return [...items, ...tuple];
}

function entriesOf(node: SchemaNode, values: unknown[], path: string): Child[] {
    if (typeof node.additionalProperties !== 'object') {
        return [];
    }

    const entries = values.filter(isRecord).flatMap((record) => Object.values(record));

    return [{ node: node.additionalProperties, path: `${path}{}`, values: entries }];
}

function childrenOf(node: SchemaNode, values: unknown[], path: string): Child[] {
    return [
        ...propertiesOf(node, values, path),
        ...elementsOf(node, values, path),
        ...entriesOf(node, values, path),
    ];
}

function poolOf(pools: Map<string, Pool>, key: string, node: SchemaNode, path: string): Pool {
    const found = pools.get(key);

    if (found !== undefined) {
        return found;
    }

    const pool: Pool = { node, path, values: [] };

    pools.set(key, pool);

    return pool;
}

function definitionOf(walk: Walk, reference: string): [string, SchemaNode] {
    const name = reference.slice(reference.lastIndexOf('/') + 1);
    const node = walk.defs[name];

    if (node === undefined) {
        throw new Error(`the schema names a definition it does not have: ${reference}`);
    }

    return [name, node];
}

/** First pass: gather every value that reaches a definition, a union or an enum, wherever it sits. */
function discover(walk: Walk, node: SchemaNode, values: unknown[], path: string): void {
    if (values.length === 0 || isExempt(walk.exempt, path)) {
        return;
    }

    if (node.$ref !== undefined) {
        const [, definition] = definitionOf(walk, node.$ref);
        const pool = poolOf(walk.shared.refs, JSON.stringify(definition), definition, path);
        const fresh = values.filter((value) => !pool.values.includes(value));

        pool.values.push(...fresh);
        discover(walk, definition, fresh, pool.path);

        return;
    }

    const options = optionsOf(node);

    if (options !== undefined) {
        poolOf(walk.shared.unions, JSON.stringify(node), node, path).values.push(...values);
        options.forEach((option, index) => {
            const own = values.filter((value) => matches(option, value));

            discover(walk, option, own, `${path}<${labelOf(option, index)}>`);
        });

        return;
    }

    if (node.enum !== undefined) {
        poolOf(walk.shared.enums, JSON.stringify(node), node, path).values.push(...values);
    }

    for (const child of childrenOf(node, values, path)) {
        discover(walk, child.node, child.values, child.path);
    }
}

/** A value that is the default, empty or nothing proves no more than leaving the field out. */
function isBlank(node: SchemaNode, value: unknown): boolean {
    return value === node.default || value === '' || (isList(value) && value.length === 0);
}

/**
 * Second pass: every path of the schema has a value that says something. A definition, a union
 * and an enum are checked from the pool of what reached them, so a variant that appears at any
 * path of the sample is a variant covered.
 */
function check(walk: Walk, node: SchemaNode, values: unknown[], path: string): void {
    if (isExempt(walk.exempt, path) || isAny(node)) {
        return;
    }

    if (values.length === 0) {
        walk.shared.problems.add(`${path}: never appears`);

        return;
    }

    if (node.$ref !== undefined || optionsOf(node) !== undefined) {
        return;
    }

    const children = childrenOf(node, values, path);

    if (children.length === 0 && values.every((value) => isBlank(node, value))) {
        walk.shared.problems.add(`${path}: only its default or empty values appear`);
    }

    for (const child of children) {
        check(walk, child.node, child.values, child.path);
    }
}

function checkUnion(walk: Walk, pool: Pool): void {
    (optionsOf(pool.node) ?? []).forEach((option, index) => {
        const own = pool.values.filter((value) => matches(option, value));

        check(walk, option, own, `${pool.path}<${labelOf(option, index)}>`);
    });
}

function checkEnum(walk: Walk, pool: Pool): void {
    for (const member of pool.node.enum ?? []) {
        if (!pool.values.includes(member)) {
            walk.shared.problems.add(`${pool.path}: ${String(member)} never appears`);
        }
    }
}

/**
 * What the schemas say that the instances never do, one line each, sorted. A line is a path that
 * no instance reaches, one whose values are all blank, a variant of a union that no instance
 * takes or a member of an enum that no instance holds. The targets are walked together: a union
 * that two of them share is satisfied by a variant taken at any path of either. Each schema is
 * what `z.toJSONSchema` wrote with `io: 'input'`; `exempt` lists paths, each starting at the name
 * of its target, that are no data of the user: the caller writes the reason beside each.
 */
export function uncoveredLeaves(
    targets: readonly SchemaTarget[],
    exempt: readonly string[] = [],
): string[] {
    const shared: Shared = {
        refs: new Map(),
        unions: new Map(),
        enums: new Map(),
        problems: new Set(),
    };
    const walks = targets.map((target) => {
        const { root, defs } = parseSchema(target.schema);

        return { target, root, walk: { defs, exempt, shared } };
    });

    for (const { target, root, walk } of walks) {
        discover(walk, root, [...target.instances], target.name);
    }

    for (const { target, root, walk } of walks) {
        check(walk, root, [...target.instances], target.name);
    }

    const walk: Walk = { defs: {}, exempt, shared };

    for (const pool of shared.refs.values()) {
        check(walk, pool.node, pool.values, pool.path);
    }

    for (const pool of shared.unions.values()) {
        checkUnion(walk, pool);
    }

    for (const pool of shared.enums.values()) {
        checkEnum(walk, pool);
    }

    return [...shared.problems].sort();
}
