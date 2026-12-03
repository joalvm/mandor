import { childPath, newId } from '@mandor/schema';
import {
    createCollection,
    createCollectionFolder,
    nodePlaces,
    readCollectionTree,
    removeCollectionNode,
} from '@mandor/store-fs';
import type { CallToolResult, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { idAddress } from '../address/address.js';
import type { McpContext } from './mcp-context.js';
import { findGroup, nodeIdOf } from './node-place.js';
import { findWorkspace } from './served-workspace.js';
import { jsonResult } from './tool-result.js';
import { writtenInRepo } from './written-in-repo.js';

const CREATE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;

const NAME = z.string().describe('The name a person reads in the app.');

const ID = z.string().describe('The id list_items gives.');

async function collection(
    context: McpContext,
    written: string,
    name: string,
): Promise<CallToolResult> {
    const { repo, workspace } = await findWorkspace(context, written);
    const id = newId();

    return jsonResult(
        await writtenInRepo({
            repo,
            paths: nodePlaces(repo.root, workspace.id, id),
            change: () => ({ kind: 'create-folder', name }),
            work: async () => ({
                id: nodeIdOf(
                    workspace.id,
                    await createCollection(repo.root, workspace.id, { id, name }),
                ),
            }),
        }),
    );
}

async function folder(context: McpContext, parent: string, name: string): Promise<CallToolResult> {
    const place = await findGroup(context, parent);
    const { repo, workspace } = place.found;
    const id = newId();

    return jsonResult(
        await writtenInRepo({
            repo,
            paths: nodePlaces(repo.root, workspace.id, childPath(place.path, id)),
            change: () => ({ kind: 'create-folder', name }),
            work: async () => ({
                id: nodeIdOf(
                    workspace.id,
                    await createCollectionFolder(repo.root, workspace.id, place.path, { id, name }),
                ),
            }),
        }),
    );
}

/**
 * Deletes a collection or folder that holds nothing. One that still holds items is refused: what
 * goes is told item by item, each with the hash that shows it was read.
 */
async function emptyFolder(context: McpContext, id: string): Promise<CallToolResult> {
    const place = await findGroup(context, id);
    const { repo, workspace } = place.found;
    const tree = await readCollectionTree(repo.root, workspace.id);
    const [node] = idAddress(id)
        .place(tree.nodes)
        .flatMap(({ nodes }) => nodes);
    const held = node !== undefined && 'children' in node ? node.children.length : 0;

    if (held > 0) {
        throw new Error(
            `"${id}" holds ${String(held)} things. Delete them first: delete_items for items, delete_folder for empty folders.`,
        );
    }

    return jsonResult(
        await writtenInRepo({
            repo,
            paths: nodePlaces(repo.root, workspace.id, place.path),
            change: () => ({ kind: 'delete-folder', name: node?.name ?? '' }),
            work: async () => {
                await removeCollectionNode(repo.root, workspace.id, place.path);

                return { deleted: id };
            },
        }),
    );
}

/** The tools that make and take away the groups items live in. */
export function registerFolderTools(server: McpServer, context: McpContext): void {
    server.registerTool(
        'create_collection',
        {
            title: 'Create a collection',
            description:
                'A collection at the top of a workspace, where folders and items go. Answers its id.',
            inputSchema: z.object({
                workspace: z.string().describe('The workspace, by its name or its id.'),
                name: NAME,
            }),
            annotations: CREATE,
        },
        ({ workspace, name }) => collection(context, workspace, name),
    );
    server.registerTool(
        'create_folder',
        {
            title: 'Create a folder',
            description: 'A folder inside a collection or another folder. Answers its id.',
            inputSchema: z.object({ parent: ID, name: NAME }),
            annotations: CREATE,
        },
        ({ parent, name }) => folder(context, parent, name),
    );
    server.registerTool(
        'delete_folder',
        {
            title: 'Delete an empty folder',
            description:
                'Deletes a collection or folder that holds nothing. One that still holds items is refused: delete them with delete_items first.',
            inputSchema: z.object({ id: ID }),
            annotations: {
                readOnlyHint: false,
                destructiveHint: true,
                idempotentHint: false,
                openWorldHint: false,
            },
        },
        ({ id }) => emptyFolder(context, id),
    );
}
