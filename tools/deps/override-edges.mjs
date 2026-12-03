import semver from 'semver';

/** What the lockfile keeps of an installed package; a workspace also keeps its dev dependencies. */
const INSTALLED = ['dependencies', 'optionalDependencies', 'peerDependencies'];
const DECLARED = [...INSTALLED, 'devDependencies'];

/** `name` or `name@range`, the two shapes an override key takes. */
function selectorOf(key) {
    const at = key.lastIndexOf('@');

    return at > 0
        ? { name: key.slice(0, at), range: key.slice(at + 1) }
        : { name: key, range: '*' };
}

function entryOf(key, value, path, parent) {
    const { name, range } = selectorOf(path.at(-1));

    return { key, name, range, value, path, parent };
}

function nestedEntries(key, value) {
    const parent = selectorOf(key);
    // `.` is the parent's own version: it replaces the parent, wherever it is asked for.
    const own =
        value['.'] === undefined ? [] : [{ ...entryOf(key, value['.'], [key]), path: [key, '.'] }];
    const children = Object.entries(value)
        .filter(([child]) => child !== '.')
        .map(([child, version]) => {
            if (typeof version !== 'string') {
                throw new Error(`"${key} > ${child}" nests deeper than one parent.`);
            }

            return entryOf(`${key} > ${child}`, version, [key, child], parent);
        });

    return [...own, ...children];
}

/**
 * Every override of the root manifest, one entry per package it replaces. A nested one is named
 * `parent > name`: it replaces `name` only where `parent` asks for it.
 */
export function overrideEntries(overrides) {
    return Object.entries(overrides).flatMap(([key, value]) =>
        typeof value === 'string' ? [entryOf(key, value, [key])] : nestedEntries(key, value),
    );
}

function underParent(parent, path, meta) {
    if (parent === undefined) {
        return true;
    }

    const named = path.endsWith(`node_modules/${parent.name}`);

    return named && (parent.range === '*' || semver.satisfies(meta.version ?? '', parent.range));
}

/** Whether a declared range is one the override key picks: npm matches key and edge by overlap. */
function picks(spec, range) {
    if (semver.validRange(spec) === null) {
        return range === '*';
    }

    return range === '*' || semver.intersects(spec, range);
}

/**
 * The edges an override rewrites: each package of the lockfile that asks for the package it
 * replaces, under its parent if it has one, and the range it asks for.
 */
export function edgesOf(entry, packages) {
    return Object.entries(packages)
        .filter(([path, meta]) => underParent(entry.parent, path, meta))
        .flatMap(([path, meta]) =>
            (path.includes('node_modules/') ? INSTALLED : DECLARED)
                .map((kind) => meta[kind]?.[entry.name])
                .filter((spec) => spec !== undefined && picks(spec, entry.range))
                .map((spec) => ({ from: path, spec })),
        );
}

/** The versions Mandor itself asks for a package, in the root manifest and every workspace. */
export function declaredByMandor(name, packages) {
    return Object.entries(packages)
        .filter(([path]) => !path.includes('node_modules/'))
        .flatMap(([, meta]) => DECLARED.map((kind) => meta[kind]?.[name]))
        .filter((spec) => spec !== undefined);
}

function bounded(edges) {
    return edges.filter(({ spec }) => semver.validRange(spec) !== null);
}

/**
 * What the edges say of an override. `needed`: one of them asks only for older versions, which
 * npm would install without it. `heldBack`: those it gives less than they ask. `crossing`: those
 * it gives a major they never asked for. A copy of our own (`file:`) is needed while anyone asks.
 */
export function verdictOf(entry, edges) {
    if (entry.value.startsWith('file:')) {
        return { needed: edges.length > 0, heldBack: [], crossing: [] };
    }

    const ranged = bounded(edges);

    return {
        needed: ranged.some(({ spec }) => semver.gtr(entry.value, spec)),
        heldBack: ranged.filter(({ spec }) => semver.ltr(entry.value, spec)),
        crossing: ranged.filter(({ spec }) =>
            semver.gtr(entry.value, `^${semver.minVersion(spec)?.version ?? '0.0.0'}`),
        ),
    };
}
