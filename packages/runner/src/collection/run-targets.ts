import { type CollectionNode, REQUEST_ITEM_KIND } from '@mandor/schema';

/** A request of a run: where it lives in its collection, its name, and the names above it. */
export type RunTarget = { id: string; name: string; trail: string[] };

/** What a run is pointed at: whether the tree holds it, and the requests under it, in order. */
type RunTargets = { found: boolean; targets: RunTarget[] };

/** A node of the tree as a run sees it: whatever its kind, and whether it is a request. */
type Walked = RunTarget & { request: boolean };

/** Every node of the tree in the order it is shown, each with the names above it. */
function walked(nodes: readonly CollectionNode[], above: readonly string[]): Walked[] {
    return nodes.flatMap((node) => {
        const trail = [...above, node.name];

        if (node.kind === 'item') {
            return [
                {
                    id: node.path,
                    name: node.name,
                    trail,
                    request: node.itemKind === REQUEST_ITEM_KIND,
                },
            ];
        }

        return [
            { id: node.path, name: node.name, trail, request: false },
            ...walked(node.children, trail),
        ];
    });
}

/** Whether a path is the target or below it; a sibling whose name starts the same is not. */
export function underTarget(path: string, target: string): boolean {
    return path === target || path.startsWith(`${target}/`);
}

/**
 * The requests a run sends when pointed at a collection, a folder or one request: those under it,
 * in the order the tree shows them. An item of another kind is not sent.
 */
export function runTargets(nodes: readonly CollectionNode[], target: string): RunTargets {
    const all = walked(nodes, []);

    return {
        found: all.some(({ id }) => id === target),
        targets: all
            .filter(({ id, request }) => request && underTarget(id, target))
            .map(({ id, name, trail }) => ({ id, name, trail })),
    };
}
