import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { inTurn } from '@mandor/store-fs';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXIT_CODE } from '../../../src/cli/exit-code.js';
import { runMandor } from '../../../src/cli/run-mandor.js';
import { MCP_USAGE } from '../../../src/cli/usage.js';
import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { type TestIo, testIo } from '../support/test-io.js';

let fixture: CliFixture;

beforeEach(async () => {
    fixture = await startCliFixture();
});

afterEach(async () => {
    await fixture.stop();
});

/** `mandor mcp` started as an agent starts it, its stdio played by one end of a linked pair. */
function started(
    argv: string[],
    signal = new AbortController().signal,
    appData = fixture.appData,
): {
    ran: TestIo;
    agent: InMemoryTransport;
    code: Promise<number>;
} {
    const [agent, wire] = InMemoryTransport.createLinkedPair();
    const ran = testIo(['mcp', ...argv], { appData, signal, mcpWire: () => wire });

    return { ran, agent, code: runMandor(ran.io) };
}

async function connected(agent: InMemoryTransport): Promise<Client> {
    const client = new Client({ name: 'test-agent', version: '1.0.0' });

    await client.connect(agent);

    return client;
}

describe('mandor mcp', () => {
    it('prints its help with --help and serves nothing', async () => {
        const ran = testIo(['mcp', '--help'], { appData: fixture.appData });

        await expect(runMandor(ran.io)).resolves.toBe(EXIT_CODE.passed);
        expect(ran.out.text()).toBe(MCP_USAGE);
    });

    /** The agent owns the life of the server: it ends when the agent closes its end. */
    it('serves the agent until it closes, then exits 0', async () => {
        const { ran, agent, code } = started([]);
        const client = await connected(agent);
        const { tools } = await client.listTools();

        expect(tools.map(({ name }) => name)).toContain('list_workspaces');

        await client.close();

        await expect(code).resolves.toBe(EXIT_CODE.passed);
        expect(ran.out.text()).toBe('');
    });

    /** An agent is often set up before the app is first opened: each tool tells the person why. */
    it('serves a machine with no origin yet, each tool asking to open Mandor once', async () => {
        const signal = new AbortController().signal;
        const { ran, agent, code } = started([], signal, join(fixture.root, 'no-app-yet'));
        const client = await connected(agent);
        const answer = await client.callTool({ name: 'list_workspaces', arguments: {} });

        expect(answer.isError).toBe(true);
        expect(JSON.stringify(answer.content)).toContain('open Mandor once');
        expect(ran.err.text()).toContain('no origin');

        await client.close();

        await expect(code).resolves.toBe(EXIT_CODE.passed);
    });

    it('stops serving on the first Ctrl+C', async () => {
        const abort = new AbortController();
        const { agent, code } = started([], abort.signal);
        const client = await connected(agent);
        const closed = new Promise<void>((resolve) => {
            client.onclose = resolve;
        });

        abort.abort();

        await expect(code).resolves.toBe(EXIT_CODE.passed);
        await closed;
    });

    /** A write in its turn when the agent leaves is finished: one cut half way stays torn. */
    it('leaves only once the writes in flight are over', async () => {
        const { agent, code } = started([]);
        const client = await connected(agent);
        const events: string[] = [];
        let release: () => void = () => undefined;
        const opened = new Promise<void>((resolve) => {
            release = resolve;
        });
        const write = inTurn(fixture.root, async () => {
            await opened;
            await writeFile(join(fixture.root, 'late.txt'), 'late\n');
            events.push('written');
        });
        const exited = code.then(() => events.push('exited'));

        await client.close();
        release();
        await Promise.all([write, exited]);

        expect(events).toEqual(['written', 'exited']);
    });

    /** A server started wrong says why at once, not at the first call of an agent. */
    it('refuses an origin that is not here before it serves', async () => {
        const ran = testIo(['mcp', '--origin', 'Nope'], { appData: fixture.appData });

        await expect(runMandor(ran.io)).resolves.toBe(EXIT_CODE.usage);
        expect(ran.err.text()).toContain('No origin is named "Nope"');
        expect(ran.err.text()).not.toContain('MCP wire');
    });
});
