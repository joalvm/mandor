import { execFileSync } from 'node:child_process';

import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { expect } from 'vitest';
import type { z } from 'zod';

import { mandorMcpServer } from '../../../src/mcp/mcp-server.js';
import { testIo, type TestIo } from './test-io.js';

/** What a tool answered: whether it refused, and its one text. */
type Answer = { isError: boolean; text: string };

/** An agent connected to the server in this process, as a client of the SDK speaks to it. */
export type McpSession = {
    call: (name: string, args?: Record<string, unknown>) => Promise<Answer>;
    /** Calls a tool that must answer, and reads its JSON with `schema`. */
    json: <T>(name: string, args: Record<string, unknown>, schema: z.ZodType<T>) => Promise<T>;
    /** Calls a tool that must refuse, and answers the reason it told the agent. */
    refusal: (name: string, args: Record<string, unknown>) => Promise<string>;
    client: Client;
    test: TestIo;
    close: () => Promise<void>;
};

function textOf(content: readonly { type: string }[]): string {
    return content.map((block) => ('text' in block ? String(block.text) : '')).join('');
}

/** Serves the origins remembered under `appData`, or the folders in `repos`, to one client. */
export async function startMcpSession(
    appData: string,
    { repos = [], origin = null }: { repos?: string[]; origin?: string | null } = {},
): Promise<McpSession> {
    const test = testIo(['mcp'], { appData });
    const server = mandorMcpServer({ io: test.io, repos, origin });
    const client = new Client({ name: 'test-agent', version: '1.0.0' });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();

    await server.connect(serverSide);
    await client.connect(clientSide);

    async function call(name: string, args: Record<string, unknown> = {}): Promise<Answer> {
        const result = await client.callTool({ name, arguments: args });

        return { isError: result.isError === true, text: textOf(result.content) };
    }

    return {
        call,
        json: async (name, args, schema) => {
            const answer = await call(name, args);

            expect(answer.isError, answer.text).toBe(false);

            return schema.parse(JSON.parse(answer.text));
        },
        refusal: async (name, args) => {
            const answer = await call(name, args);

            expect(answer.isError, answer.text).toBe(true);

            return answer.text;
        },
        client,
        test,
        close: async () => {
            await client.close();
            await server.close();
        },
    };
}

/** The subject of the last commit of the repo at `root`. */
export function lastCommit(root: string): string {
    return execFileSync('git', ['log', '-1', '--format=%s'], {
        cwd: root,
        encoding: 'utf8',
    }).trim();
}
