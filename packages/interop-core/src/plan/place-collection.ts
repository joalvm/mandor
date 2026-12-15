import type { ExistingResource } from '../resource/existing-resource.js';
import type { ImportResource } from '../resource/import-resource.js';
import { underCollection } from '../resource/collection-resource.js';

/** The places that live under the collection route: the collection, its folders and its items. */
const UNDER_COLLECTION = new Set<ImportResource['place']>(['collection', 'folder', 'item']);

/** Where each collection of the import lands: its route in the workspace, by the one it arrives with. */
type Homes = ReadonlyMap<string, string>;

/**
 * Moves the whole import onto the routes its collections should take in this workspace. A
 * collection the same document wrote before keeps its own; a collection a person made is never
 * touched: the import files its own under a new id, so nothing the document carries lands inside
 * a stranger's collection.
 *
 * A document that carries several collections names none by an id, so the same document's
 * collection is the one of its name. Once those are found, the only one left of the document and
 * the only one left of its source are the same, whatever the person renamed it to; any other is
 * filed under a new id, so two collections are never mixed.
 */
export function placeCollection(
    resources: readonly ImportResource[],
    existing: readonly ExistingResource[],
    mint: () => string,
): readonly ImportResource[] {
    const collections = resources.filter((resource) => resource.place === 'collection');
    const homes = homesOf(collections, existing, mint);

    if (collections.every((collection) => homes.get(collection.route) === collection.route)) {
        return resources;
    }

    return resources.map((resource) => rerouted(resource, homes));
}

function homesOf(
    collections: readonly ImportResource[],
    existing: readonly ExistingResource[],
    mint: () => string,
): Homes {
    const owned = existing.filter(
        (each) =>
            each.place === 'collection' &&
            collections.some((collection) => sameSource(each, collection)),
    );
    const homes = namedHomes(collections, owned);
    const left = collections.filter((collection) => !homes.has(collection.route));
    const taken = new Set(homes.values());
    const free = owned.filter((each) => !taken.has(each.route));

    for (const [from, to] of renamedHome(left, free)) {
        homes.set(from, to);
    }

    for (const collection of left.filter((each) => !homes.has(each.route))) {
        homes.set(collection.route, mint());
    }

    return homes;
}

/** The collections the same document wrote, each found by its name and claimed by one only. */
function namedHomes(
    collections: readonly ImportResource[],
    owned: readonly ExistingResource[],
): Map<string, string> {
    const homes = new Map<string, string>();
    const taken = new Set<string>();

    for (const collection of collections) {
        const home = owned.find(
            (each) =>
                each.name === collection.name &&
                sameSource(each, collection) &&
                !taken.has(each.route),
        );

        if (home !== undefined) {
            homes.set(collection.route, home.route);
            taken.add(home.route);
        }
    }

    return homes;
}

/** One left on each side, of the same source: the one the person renamed, as a pair of routes. */
function renamedHome(
    left: readonly ImportResource[],
    free: readonly ExistingResource[],
): (readonly [string, string])[] {
    if (left.length !== 1 || free.length !== 1) {
        return [];
    }

    return left.flatMap((only) =>
        free
            .filter((home) => sameSource(home, only))
            .map((home) => [only.route, home.route] as const),
    );
}

function sameSource(current: ExistingResource, collection: ImportResource): boolean {
    return (
        current.origin?.kind === collection.origin.kind &&
        current.origin.sourceId === collection.origin.sourceId
    );
}

/** The resource on the route of the collection it sits under, or as it came if it sits under none. */
function rerouted(resource: ImportResource, homes: Homes): ImportResource {
    if (!UNDER_COLLECTION.has(resource.place)) {
        return resource;
    }

    for (const [from, to] of homes) {
        const local = localRoute(resource.route, from);

        if (local !== undefined) {
            return { ...resource, route: underCollection(to, local) };
        }
    }

    return resource;
}

/** The route inside the collection, or nothing for a route that does not sit under it. */
function localRoute(route: string, collection: string): string | undefined {
    if (route === collection) {
        return '';
    }

    return route.startsWith(`${collection}/`) ? route.slice(collection.length + 1) : undefined;
}
