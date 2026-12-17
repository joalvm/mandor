import type { ImportResource } from '../resource/import-resource.js';

/**
 * The resources after a step that moved some of them, with no two on the same place and route.
 * A moved resource that lands where another one stands goes back to the route it brought, and
 * so on until none clashes, because writing two resources to one route loses one of them. What
 * was not moved is never touched: two that brought the same route clash as they did before.
 */
export function keepRoutesApart(
    brought: readonly ImportResource[],
    moved: readonly ImportResource[],
): readonly ImportResource[] {
    let settled = moved;
    let clashing = movedAndClashing(brought, settled);

    while (clashing.size > 0) {
        const before = settled;

        settled = before.map((resource, index) =>
            clashing.has(index) ? (brought[index] ?? resource) : resource,
        );
        clashing = movedAndClashing(brought, settled);
    }

    return settled;
}

function movedAndClashing(
    brought: readonly ImportResource[],
    settled: readonly ImportResource[],
): Set<number> {
    return new Set(
        settled.flatMap((resource, index) =>
            resource.route !== brought[index]?.route && sharesRoute(settled, resource, index)
                ? [index]
                : [],
        ),
    );
}

function sharesRoute(
    settled: readonly ImportResource[],
    resource: ImportResource,
    index: number,
): boolean {
    return settled.some(
        (other, at) =>
            at !== index && other.place === resource.place && other.route === resource.route,
    );
}
