import type { OutlineNode, WorkspaceData } from '@mandor/interop-core';

/*
 * Where a difference of the ledger sits in the outline of the piece it was found in: the path of
 * a difference names each entity it goes through by its place in the sample, and the outline
 * names each node by the same places.
 */

/** The outline id of each entity a path goes through, from the one above it and the piece. */
const ID_OF = new Map<string, (above: string, index: number, piece: WorkspaceData) => string>([
    ['collections', (_, index) => `collection/${String(index)}`],
    ['folders', (above, index) => `${above}/folder/${String(index)}`],
    ['items', (above, index) => `${above}/item/${String(index)}`],
    ['environments', (_, index, piece) => `environment/${piece.environments[index]?.id ?? ''}`],
    ['connections', (_, index, piece) => `connection/${piece.connections[index]?.id ?? ''}`],
]);

const ENTITY = /^\.?(collections|folders|items|environments|connections)\[(\d+):[^\]]*\]/u;

/** The id of the deepest entity a path names by its place in the sample; none above the first. */
export function entityIdOf(path: string, piece: WorkspaceData): string | undefined {
    let rest = path;
    let id: string | undefined;

    for (let match = ENTITY.exec(rest); match !== null; match = ENTITY.exec(rest)) {
        const [whole, list = '', index = ''] = match;

        id = ID_OF.get(list)?.(id ?? '', Number(index), piece);
        rest = rest.slice(whole.length);
    }

    return id;
}

/** The nodes from the top of the outline down to the one with `id`, both ends in; none when it is not there. */
export function chainTo(nodes: readonly OutlineNode[], id: string): OutlineNode[] {
    for (const node of nodes) {
        const below = node.id === id ? [] : chainTo(node.children, id);

        if (node.id === id || below.length > 0) {
            return [node, ...below];
        }
    }

    return [];
}
