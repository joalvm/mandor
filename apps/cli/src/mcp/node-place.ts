import { segmentsOf } from '@mandor/schema';
import { isFolder } from '@mandor/store-fs';

import type { FoundWorkspace } from '../repos/repo-workspaces.js';
import { type McpContext, servedWorkspaces } from './mcp-context.js';
import { assertApp } from './workspace-app.js';

/** A node of a workspace, found: the workspace it lives in, its path there and its id. */
export type NodePlace = { found: FoundWorkspace; path: string; id: string };

/** The id a tool hands out for a node: the id of its workspace and its path, as `ls` prints it. */
export function nodeIdOf(workspaceId: string, path: string): string {
    return `${workspaceId}/${path}`;
}

/**
 * The workspace with this id. Two origins of one machine never share an id unless one was copied
 * from the other: then the server is started on one of them, and nothing is guessed.
 */
function workspaceWithId(found: readonly FoundWorkspace[], workspaceId: string): FoundWorkspace {
    const matched = found.filter(({ workspace }) => workspace.id === workspaceId);
    const [only] = matched;

    if (only === undefined) {
        throw new Error(`No workspace has the id "${workspaceId}". list_workspaces tells the ids.`);
    }

    if (matched.length > 1) {
        const origins = matched.map(({ repo }) => repo.origin).join(', ');

        throw new Error(
            `Workspace "${workspaceId}" is in ${String(matched.length)} origins (${origins}): ask the person to start the server on one, with --origin <name>.`,
        );
    }

    return only;
}

/**
 * The node an id names. The path is checked before any file is named from it: an id that climbs
 * out of its workspace names nothing.
 */
export function nodePlaceOf(found: readonly FoundWorkspace[], id: string): NodePlace {
    const cut = id.indexOf('/');
    const path = id.slice(cut + 1);

    if (cut <= 0 || path === '') {
        throw new Error(
            `"${id}" is no id. Ids are <workspace id>/<path>, as list_items gives them.`,
        );
    }

    segmentsOf(path);

    return { found: workspaceWithId(found, id.slice(0, cut)), path, id };
}

/**
 * The connection an id names: a workspace of Realtime and the id of one file in it, never a path.
 * An item handed where a connection goes is told as such, before any file is named from it.
 */
export function connectionIdPlace(found: readonly FoundWorkspace[], id: string): NodePlace {
    const place = nodePlaceOf(found, id);

    assertApp(place.found, 'realtime');

    if (place.path.includes('/')) {
        throw new Error(`"${id}" is no connection. list_connections gives their ids.`);
    }

    return place;
}

/** The node an id names, among the workspaces the server serves now. */
export async function findNode(context: McpContext, id: string): Promise<NodePlace> {
    return nodePlaceOf(await servedWorkspaces(context), id);
}

/**
 * Refuses a place that is no collection or folder: nothing else holds items. A write checks it in
 * the turn of its repo, so a folder taken away by a call before it is not made again by this one.
 */
export async function assertGroup(place: NodePlace): Promise<void> {
    if (!(await isFolder(place.found.repo.root, place.found.workspace.id, place.path))) {
        throw new Error(
            `"${place.id}" is no collection or folder. list_items gives the ones there are.`,
        );
    }
}
