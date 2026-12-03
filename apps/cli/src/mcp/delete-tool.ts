import type { RepoChange } from '@mandor/git';
import {
    ChangedOnDiskError,
    connectionFile,
    deleteConnection,
    isFolder,
    itemFile,
    nameInText,
    nodePlaces,
    removeCollectionNode,
    repoRelative,
    unchangedText,
} from '@mandor/store-fs';
import type { CallToolResult, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import type { FoundWorkspace } from '../repos/repo-workspaces.js';
import { asRead } from './as-read.js';
import { type McpContext, servedWorkspaces } from './mcp-context.js';
import { connectionIdPlace, nodePlaceOf } from './node-place.js';
import { jsonResult } from './tool-result.js';
import { type Committed, writtenInRepo } from './written-in-repo.js';

const READ_ENTRIES = z
    .array(
        z.object({
            id: z.string(),
            expectedHash: z.string().describe('The hash it had when you read it.'),
        }),
    )
    .optional();

const INPUT = z.object({
    items: READ_ENTRIES.describe('Requests or messages, by the id list_items gives.'),
    connections: READ_ENTRIES.describe(
        'Connections of Realtime, by the id list_connections gives.',
    ),
});

type Entry = { id: string; expectedHash: string };

/** One thing to delete, found: its file, the paths its commit takes, and how its commit reads. */
type Doomed = {
    id: string;
    expectedHash: string;
    found: FoundWorkspace;
    file: string;
    paths: string[];
    change: (name: string) => RepoChange;
    remove: () => Promise<void>;
};

async function itemDoomed(found: readonly FoundWorkspace[], entry: Entry): Promise<Doomed> {
    const place = nodePlaceOf(found, entry.id);
    const { repo, workspace } = place.found;

    if (await isFolder(repo.root, workspace.id, place.path)) {
        throw new Error(`"${entry.id}" is a folder: delete_folder takes it once it is empty.`);
    }

    return {
        ...entry,
        found: place.found,
        file: itemFile(repo.root, workspace.id, place.path),
        paths: nodePlaces(repo.root, workspace.id, place.path),
        change: (name) => ({ kind: 'delete-item', name }),
        remove: () => removeCollectionNode(repo.root, workspace.id, place.path),
    };
}

function connectionDoomed(found: readonly FoundWorkspace[], entry: Entry): Doomed {
    const place = connectionIdPlace(found, entry.id);
    const { repo, workspace } = place.found;
    const file = connectionFile(repo.root, workspace.id, place.path);

    return {
        ...entry,
        found: place.found,
        file,
        paths: [repoRelative(repo.root, file)],
        change: (name) => ({ kind: 'delete-connection', name }),
        remove: () => deleteConnection(repo.root, workspace.id, place.path),
    };
}

/** Whether it still says what was read; the ones that do not are what the refusal names. */
async function isStale(doomed: Doomed): Promise<boolean> {
    return unchangedText(doomed.file, doomed.expectedHash).then(
        () => false,
        (error: unknown) => {
            if (error instanceof ChangedOnDiskError) {
                return true;
            }

            throw error;
        },
    );
}

/** Deletes one, checked again in the turn of its repo, in a commit of its own as the app does. */
async function deleted(doomed: Doomed): Promise<{ id: string; name: string } & Committed> {
    const { repo } = doomed.found;

    return writtenInRepo({
        repo,
        paths: doomed.paths,
        change: ({ name }) => doomed.change(name),
        work: async () => {
            const text = await asRead(doomed.id, () =>
                unchangedText(doomed.file, doomed.expectedHash),
            );

            await doomed.remove();

            return { id: doomed.id, name: nameInText(repoRelative(repo.root, doomed.file), text) };
        },
    });
}

/**
 * Deletes every one or none. Each is checked against the hash it was read with before anything
 * goes: an agent that cleans up what it made must not take what a person changed since.
 */
async function deleteAll(
    context: McpContext,
    { items = [], connections = [] }: z.infer<typeof INPUT>,
): Promise<CallToolResult> {
    const found = await servedWorkspaces(context);
    const doomed = [
        ...(await Promise.all(items.map((entry) => itemDoomed(found, entry)))),
        ...connections.map((entry) => connectionDoomed(found, entry)),
    ];
    const changed = await Promise.all(doomed.map(isStale));
    const stale = doomed.filter((_each, index) => changed[index] === true).map(({ id }) => id);

    if (stale.length > 0) {
        throw new Error(
            `Nothing was deleted: ${stale.join(', ')} changed since you read it, or is gone. Read again, and decide with what is there now.`,
        );
    }

    const results = [];

    for (const each of doomed) {
        results.push(await deleted(each));
    }

    return jsonResult({ deleted: results });
}

/** The tool that takes away items and connections an agent read. */
export function registerDeleteTool(server: McpServer, context: McpContext): void {
    server.registerTool(
        'delete_items',
        {
            title: 'Delete items and connections',
            description:
                'Deletes requests, messages and connections, each with the hash it had when you read it. If any changed since, nothing is deleted. Each deletion is one change in the history of the origin, which keeps it.',
            inputSchema: INPUT,
            annotations: {
                readOnlyHint: false,
                destructiveHint: true,
                idempotentHint: false,
                openWorldHint: false,
            },
        },
        (input) => deleteAll(context, input),
    );
}
