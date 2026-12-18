import { afterEach, describe, expect, it, vi } from 'vitest';

import { answerOperation, startOperation, stopOperation } from '../../src/manager/operations.js';

import { startAckOnlyServer, type ScriptedServer } from '../support/graphql-scripted-server.js';
import { GRAPHQL } from '../support/graphql-manager.js';
import { watchManager, type ManagerWatch } from '../support/manager-watch.js';
import { operationsDouble } from '../support/operations-double.js';
import { waitFor } from '../support/wait-for.js';

let scripted: ScriptedServer | undefined;
let watched: ManagerWatch | undefined;

afterEach(async () => {
    vi.useRealTimers();
    watched?.manager.disposeAll();
    await scripted?.close();
    scripted = undefined;
    watched = undefined;
});

/** The frames the server got for one operation, by their type. */
function typesFor(server: ScriptedServer, operationId: string): string[] {
    return server
        .received()
        .map((text) => JSON.parse(text) as { type: string; id?: string })
        .filter((frame) => frame.id === operationId)
        .map((frame) => frame.type);
}

describe('an operation that asks for its answer and gets none', () => {
    it('gives up after its deadline, tells the server, and leaves the timeline alone', async () => {
        const server = await startAckOnlyServer();

        scripted = server;
        watched = watchManager();
        await watched.manager.open({ ...GRAPHQL, url: server.url });

        const failure = await watched.manager
            .startOperation({
                connectionId: 'api',
                operationId: 'silent-late',
                payload: { query: '{ hello }' },
                silent: true,
                timeoutMs: 50, // timing-policy: the answer deadline is the rule under test
            })
            .catch((error: unknown) => error);

        expect(failure).toMatchObject({ name: 'OperationError', reason: 'timeout' });
        await waitFor(() => {
            expect(typesFor(server, 'silent-late')).toEqual(['subscribe', 'complete']);
        });
        expect(watched.records.filter((record) => record.data.includes('silent-late'))).toEqual([]);
    });

    it('does not give up once the server answered', async () => {
        const server = await startAckOnlyServer();

        scripted = server;
        watched = watchManager();
        await watched.manager.open({ ...GRAPHQL, url: server.url });

        const asking = watched.manager.startOperation({
            connectionId: 'api',
            operationId: 'silent-quick',
            payload: { query: '{ hello }' },
            silent: true,
            timeoutMs: 50, // timing-policy: the answer deadline is the rule under test
        });

        await waitFor(() => {
            expect(typesFor(server, 'silent-quick')).toEqual(['subscribe']);
        });

        for (const socket of server.clients()) {
            socket.send('{"type":"next","id":"silent-quick","payload":{"data":{"hello":"x"}}}');
            socket.send('{"type":"complete","id":"silent-quick"}');
        }

        expect(await asking).toEqual({ data: { hello: 'x' } });

        await new Promise((resolve) => {
            // timing-policy: a deadline that must not fire is proved only by letting it pass
            setTimeout(resolve, 150);
        });

        expect(typesFor(server, 'silent-quick')).toEqual(['subscribe']);
    });
});

const SILENT = {
    connectionId: 'api',
    payload: { query: '{ hello }' },
    silent: true,
    timeoutMs: 1_000,
} as const;

const ANSWER = { kind: 'next', payload: { data: { hello: 'x' } } } as const;

describe('the deadline of a silent operation, with the server out of the picture', () => {
    /** A server that answers and never completes would otherwise leave every question in the book for good. */
    it('an answered silent operation leaves the book at its last deadline, with a stop for each', async () => {
        vi.useFakeTimers();

        const double = operationsDouble();
        const ids = Array.from({ length: 100 }, (_, index) => `ask-${String(index)}`);
        const asking = ids.map((operationId) =>
            startOperation(double.connection, { ...SILENT, operationId }),
        );

        for (const operationId of ids) {
            answerOperation(double.connection, { ...ANSWER, operationId });
        }

        expect(await Promise.all(asking)).toEqual(ids.map(() => ANSWER.payload));
        expect(double.connection.operations.size).toBe(100);

        vi.advanceTimersByTime(999);

        expect(double.connection.operations.size).toBe(100);

        vi.advanceTimersByTime(1);

        expect(double.connection.operations.size).toBe(0);
        expect(double.stopped).toEqual(ids);
        expect(vi.getTimerCount()).toBe(0);
        expect(double.recorded).toEqual([]);
    });

    it('swallows a late frame within the deadline, so it never reaches the timeline', async () => {
        vi.useFakeTimers();

        const double = operationsDouble();
        const asking = startOperation(double.connection, { ...SILENT, operationId: 'ask-1' });

        answerOperation(double.connection, { ...ANSWER, operationId: 'ask-1' });
        await asking;

        expect(answerOperation(double.connection, { ...ANSWER, operationId: 'ask-1' })).toBe(true);
        expect(double.recorded).toEqual([]);
    });

    it('stops waiting once the server completed it: the deadline has nothing left to do', async () => {
        vi.useFakeTimers();

        const double = operationsDouble();
        const asking = startOperation(double.connection, { ...SILENT, operationId: 'ask-1' });

        answerOperation(double.connection, { ...ANSWER, operationId: 'ask-1' });
        answerOperation(double.connection, { kind: 'complete', operationId: 'ask-1' });
        await asking;

        expect(double.connection.operations.size).toBe(0);
        expect(vi.getTimerCount()).toBe(0);

        vi.advanceTimersByTime(5_000);

        expect(double.stopped).toEqual([]);
    });

    it('stops waiting once the server failed it, and says why to its caller', async () => {
        vi.useFakeTimers();

        const double = operationsDouble();
        const asking = startOperation(double.connection, { ...SILENT, operationId: 'ask-1' });
        const failure = asking.catch((error: unknown) => error);

        answerOperation(double.connection, {
            kind: 'error',
            operationId: 'ask-1',
            payload: [{ message: 'no' }],
        });

        expect(await failure).toMatchObject({ name: 'OperationError', reason: 'rejected' });
        expect(vi.getTimerCount()).toBe(0);
    });

    it('stops waiting once the person stopped it', async () => {
        vi.useFakeTimers();

        const double = operationsDouble();
        const failure = startOperation(double.connection, {
            ...SILENT,
            operationId: 'ask-1',
        }).catch((error: unknown) => error);

        stopOperation(double.connection, { connectionId: 'api', operationId: 'ask-1' });

        expect(await failure).toMatchObject({ reason: 'stopped' });
        expect(vi.getTimerCount()).toBe(0);

        vi.advanceTimersByTime(5_000);

        expect(double.stopped).toEqual(['ask-1']);
    });

    it('still fails an operation nobody answered, and tells the server once', async () => {
        vi.useFakeTimers();

        const double = operationsDouble();
        const failure = startOperation(double.connection, {
            ...SILENT,
            operationId: 'ask-1',
        }).catch((error: unknown) => error);

        vi.advanceTimersByTime(1_000);

        expect(await failure).toMatchObject({ reason: 'timeout' });
        expect(double.stopped).toEqual(['ask-1']);
        expect(vi.getTimerCount()).toBe(0);
    });
});
