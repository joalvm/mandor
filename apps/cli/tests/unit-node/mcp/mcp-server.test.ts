import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { type McpSession, startMcpSession } from '../support/mcp-session.js';

let fixture: CliFixture;
let session: McpSession;

beforeEach(async () => {
    fixture = await startCliFixture();
    session = await startMcpSession(fixture.appData);
});

afterEach(async () => {
    await session.close();
    await fixture.stop();
});

const READS = [
    'list_workspaces',
    'list_items',
    'get_item',
    'list_environments',
    'list_connections',
    'list_docs',
    'get_doc',
];

const DELETES = ['delete_items', 'delete_folder', 'import_document'];

describe('the tools the server of mandor mcp offers an agent', () => {
    it('lists the ones that read, write, delete and import, and none that sends', async () => {
        const { tools } = await session.client.listTools();

        expect(tools.map(({ name }) => name).toSorted()).toEqual(
            [
                ...READS,
                ...DELETES,
                'create_collection',
                'create_folder',
                'create_request',
                'update_request',
                'create_message',
                'update_message',
                'create_connection',
                'update_connection',
            ].toSorted(),
        );
    });

    /** A client asks before a call that may destroy, and never before one that only reads. */
    it('marks what reads as read only and what takes away as destructive, all of it local', async () => {
        const { tools } = await session.client.listTools();

        for (const { name, annotations } of tools) {
            expect(annotations?.readOnlyHint, name).toBe(READS.includes(name));
            expect(annotations?.destructiveHint === true, name).toBe(DELETES.includes(name));
            expect(annotations?.openWorldHint, name).toBe(false);
        }
    });

    it('tells the agent, once, to read before it writes and to hand back the hash', () => {
        const instructions = session.client.getInstructions() ?? '';

        expect(instructions).toContain('Read before you write');
        expect(instructions).toContain('expectedHash');
    });

    it('describes every tool and the input it takes', async () => {
        const { tools } = await session.client.listTools();

        for (const { name, description, inputSchema } of tools) {
            expect(description?.length ?? 0, name).toBeGreaterThan(20);
            expect(inputSchema.type, name).toBe('object');
        }
    });
});
