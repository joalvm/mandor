import type { CollectionNode, Workspace } from '@mandor/schema';

import { UsageError } from '../cli/usage-error.js';

/** One place an address reaches in a tree: a node by its path, or the whole workspace (null). */
export type Placed = { path: string | null; nodes: CollectionNode[] };

/** What the person wrote, and how it picks workspaces and the places of their trees. */
export type Address = {
    text: string;
    holds: (workspace: Workspace) => boolean;
    place: (nodes: readonly CollectionNode[]) => Placed[];
};

function whole(nodes: readonly CollectionNode[]): Placed[] {
    return [{ path: null, nodes: [...nodes] }];
}

function childrenOf(node: CollectionNode): CollectionNode[] {
    return 'children' in node ? node.children : [];
}

/** The nodes reached by walking the names down from the top: two siblings may share a name. */
function nodesNamed(top: readonly CollectionNode[], names: readonly string[]): CollectionNode[] {
    const [first, ...rest] = names;

    return rest.reduce(
        (matched, name) => matched.flatMap(childrenOf).filter((node) => node.name === name),
        top.filter((node) => node.name === first),
    );
}

function nodesWithPath(nodes: readonly CollectionNode[], path: string): CollectionNode[] {
    return nodes.flatMap((node) =>
        node.path === path ? [node] : nodesWithPath(childrenOf(node), path),
    );
}

/** No address: every workspace, whole. */
export const EVERY_WORKSPACE: Address = { text: '', holds: () => true, place: whole };

/** An address by the names the app shows: `<workspace>/<collection>[/<folder>…][/<request>]`. */
export function nameAddress(text: string): Address {
    const [workspace, ...names] = text.split('/');

    if (workspace === undefined || workspace === '' || names.some((name) => name === '')) {
        throw new UsageError(
            `"${text}" is no address. Write it as <workspace>/<collection>[/<folder>…][/<request>].`,
        );
    }

    return {
        text,
        holds: (candidate) => candidate.name === workspace,
        place: (nodes) =>
            names.length === 0
                ? whole(nodes)
                : nodesNamed(nodes, names).map((node) => ({ path: node.path, nodes: [node] })),
    };
}

/**
 * An address by ids, as `mandor ls` prints them: the id of the workspace and the path of a node
 * under it. A path the tree does not show still reaches its place: the run says what is there.
 */
export function idAddress(text: string): Address {
    const [workspaceId, ...rest] = text.split('/');
    const path = rest.join('/');

    if (workspaceId === undefined || workspaceId === '') {
        throw new UsageError(`"${text}" is no id. Write it as "mandor ls" prints it.`);
    }

    return {
        text,
        holds: (candidate) => candidate.id === workspaceId,
        place: (nodes) =>
            path === '' ? whole(nodes) : [{ path, nodes: nodesWithPath(nodes, path) }],
    };
}
