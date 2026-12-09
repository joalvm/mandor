import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

import { expectThat, outcome, startMandor } from './smoke-child.mjs';

/** The collection the agent writes in: its id, and the folder of its files in the example repo. */
const PARENT = 'demo/health';
const FOLDER = ['workspaces', 'demo', 'collections', 'health'];

/** The requests the example repo comes with; every other one is a write of the agent. */
const SEEDED = ['ping', 'echo'];

/** Where each request the agent writes points: a file that holds it was written whole. */
const MADE = 'https://made.test/';

/** Who the agent says it is. */
const SMOKE = { name: 'smoke', version: '1' };

/** The id of the first write the agent sends at once, and how many it sends. */
const FIRST = 10;
const BURST = 6;

/**
 * The agent on the other end of `mandor mcp`: one JSON message a line on the stdin of the server,
 * each answer read off its stdout and kept by its id, whether or not anyone waits for it yet.
 */
function agentOf(child) {
    const arrived = new Map();
    const waiting = new Map();

    createInterface({ input: child.stdout }).on('line', (line) => {
        const message = JSON.parse(line);

        arrived.set(message.id, message);
        waiting.get(message.id)?.(message);
    });

    return {
        send: (messages) => {
            const lines = messages.map(
                (each) => `${JSON.stringify({ jsonrpc: '2.0', ...each })}\n`,
            );

            child.stdin.write(lines.join(''));
        },
        answer: (id) =>
            arrived.has(id)
                ? Promise.resolve(arrived.get(id))
                : new Promise((resolve) => waiting.set(id, resolve)),
    };
}

/** Writes of requests, sent at once, each with a name and a destination of its own. */
function creates() {
    return Array.from({ length: BURST }, (_, at) => ({
        id: FIRST + at,
        method: 'tools/call',
        params: {
            name: 'create_request',
            arguments: {
                parent: PARENT,
                name: `Made ${String(FIRST + at)}`,
                url: `${MADE}${String(FIRST + at)}`,
            },
        },
    }));
}

/**
 * What the folder of a collection holds that whole writes never leave: a temporary beside a file,
 * an order that does not match the files, or a request without what the agent sent.
 */
async function tornFiles(folder) {
    const names = await readdir(folder);
    const settings = await readFile(join(folder, 'collection.yaml'), 'utf8');
    const order = [...settings.matchAll(/^\s*- (\S+)$/gmu)].map(([, id]) => id).toSorted();
    const items = names
        .filter((name) => name.endsWith('.yaml') && name !== 'collection.yaml')
        .map((name) => name.slice(0, -'.yaml'.length))
        .toSorted();
    const made = items.filter((id) => !SEEDED.includes(id));
    const texts = await Promise.all(made.map((id) => readFile(join(folder, `${id}.yaml`), 'utf8')));

    return [
        ...names.filter((name) => name.endsWith('.tmp')),
        ...(order.join() === items.join()
            ? []
            : [`order [${order.join()}], files [${items.join()}]`]),
        ...made.filter((_, at) => !texts[at]?.includes(MADE)).map((id) => `${id} without its url`),
    ];
}

/**
 * `mandor mcp` over a real stdio, as an agent drives it: it answers the handshake, lists only the
 * tools it was allowed and writes what the agent sends; the agent sends writes at once and leaves
 * after the first answer, and the server exits 0 with every file whole. That a write in its turn
 * when the agent leaves is finished first, the tests of the sources prove, holding the write.
 */
export async function smokeMcp(place) {
    const child = startMandor(place, ['mcp', '--repo', place.repo]);
    const ended = outcome(child);
    const agent = agentOf(child);
    const hello = { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: SMOKE };

    agent.send([{ id: 0, method: 'initialize', params: hello }]);
    await agent.answer(0);
    agent.send([
        { method: 'notifications/initialized' },
        { id: 1, method: 'tools/list' },
        ...creates(),
    ]);

    const names = (await agent.answer(1)).result?.tools?.map(({ name }) => name) ?? [];

    const first = await Promise.race(creates().map(({ id }) => agent.answer(id)));

    child.stdin.end();

    const served = await ended;
    const torn = await tornFiles(join(place.repo, ...FOLDER));
    const read = await outcome(startMandor(place, ['ls', 'Demo/Health', '--repo', place.repo]));

    expectThat(
        names.includes('create_request') && !names.includes('send_request'),
        `mandor mcp lists the tools that write, and none that sends without --allow-execute: ${names.join(', ')}`,
        served,
    );
    expectThat(served.code === 0, 'mandor mcp exits 0 once the agent closes its end', served);
    expectThat(torn.length === 0, `mandor mcp writes whole files: ${torn.join('; ')}`, served);
    expectThat(
        first.result?.isError !== true &&
            read.code === 0 &&
            read.stderr === '' &&
            read.stdout.includes(`Made ${String(first.id)}`),
        `mandor ls reads every request the agent wrote, with no warning: ${JSON.stringify(first)}`,
        read,
    );
}
