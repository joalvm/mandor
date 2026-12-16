import { ImportOtherAppError } from '@mandor/interop-core';
import { BUNDLE_FORMAT, FormatVersionError, workspaceBundleSchema } from '@mandor/schema';
import { describe, expect, it } from 'vitest';
import { parse, stringify } from 'yaml';

import { MandorParseError } from '../../../src/mandor/document/mandor-parse-error.js';
import { parseMandorDocument } from '../../../src/mandor/document/parse-mandor-document.js';
import { fixtureText } from '../support/sample-workspace.js';

const REQUEST = { kind: 'request', name: 'List', body: { url: '{{baseUrl}}/pets' } };
const MESSAGE = { kind: 'message', name: 'Hello', body: { channel: 'chat', payload: '{}' } };
const CONNECTION = {
    id: 'chat',
    name: 'Chat',
    transport: 'websocket',
    url: 'wss://example.com/socket',
    headers: [],
    environmentId: null,
};

function textOf(app: string, rest: Record<string, unknown>): string {
    return stringify({
        mandor: 'workspace',
        formatVersion: BUNDLE_FORMAT,
        app,
        workspace: { name: 'Tienda' },
        ...rest,
    });
}

function withItems(app: string, items: unknown[]): string {
    return textOf(app, { collections: [{ name: 'Pets', items }] });
}

/** The first thing the reader says is wrong with a file, by field; nothing when it reads. */
function firstProblem(text: string, app: 'async' | 'sync'): string | undefined {
    try {
        parseMandorDocument(text, app);

        return undefined;
    } catch (error) {
        if (!(error instanceof MandorParseError)) {
            return String(error);
        }

        const [first] = error.located;

        return first === undefined ? error.problems[0] : `${first.path}: ${first.message}`;
    }
}

describe('the reader of a workspace file', () => {
    it.each([
        'sync-workspace.mandor.yaml',
        'async-workspace.mandor.yaml',
        'titled-doc.mandor.yaml',
    ])('reads %s whole, as it is written', (name) => {
        const text = fixtureText(name);
        const app = text.includes('app: async') ? 'async' : 'sync';

        expect(parseMandorDocument(text, app)).toEqual(workspaceBundleSchema.parse(parse(text)));
    });

    it('reads a file of each app that meets its contract, with what it left out filled in', () => {
        const sync = parseMandorDocument(withItems('sync', [REQUEST]), 'sync');
        const async = parseMandorDocument(withItems('async', [MESSAGE]), 'async');

        expect(sync.collections[0]?.items[0]?.name).toBe('List');
        expect(async.collections[0]?.items[0]?.name).toBe('Hello');
        expect(sync.connections).toEqual([]);
    });

    it('refuses a kind of item the app does not open, at the kind of its item', () => {
        expect(firstProblem(withItems('sync', [{ ...REQUEST, kind: 'note' }]), 'sync')).toMatch(
            /^collections\.0\.items\.0\.kind: /u,
        );
        expect(firstProblem(withItems('async', [{ ...MESSAGE, kind: 'note' }]), 'async')).toMatch(
            /^collections\.0\.items\.0\.kind: /u,
        );
    });

    it('refuses the kind of the other app, and does not read it as its own', () => {
        expect(firstProblem(withItems('sync', [REQUEST, MESSAGE]), 'sync')).toMatch(
            /^collections\.0\.items\.1\.kind: /u,
        );
        expect(firstProblem(withItems('async', [MESSAGE, REQUEST]), 'async')).toMatch(
            /^collections\.0\.items\.1\.kind: /u,
        );
    });

    it('refuses a body of another type, at the field that has it', () => {
        const wrong = { ...REQUEST, body: { url: 5 } };

        expect(firstProblem(withItems('sync', [wrong]), 'sync')).toMatch(
            /^collections\.0\.items\.0\.body\.url: /u,
        );
        expect(
            firstProblem(withItems('async', [{ ...MESSAGE, body: { payload: 7 } }]), 'async'),
        ).toMatch(/^collections\.0\.items\.0\.body\.payload: /u);
    });

    it('holds three folders deep what it holds at the top', () => {
        const deep = (item: unknown) =>
            textOf('sync', {
                collections: [
                    {
                        name: 'A',
                        folders: [
                            {
                                name: 'B',
                                folders: [{ name: 'C', folders: [{ name: 'D', items: [item] }] }],
                            },
                        ],
                    },
                ],
            });
        const at = 'collections\\.0\\.folders\\.0\\.folders\\.0\\.folders\\.0\\.items\\.0';

        expect(firstProblem(deep(REQUEST), 'sync')).toBeUndefined();
        expect(firstProblem(deep({ ...REQUEST, kind: 'note' }), 'sync')).toMatch(
            new RegExp(`^${at}\\.kind: `, 'u'),
        );
    });

    it('refuses a later version as newer, and a number that is no version at the version', () => {
        const text = withItems('sync', [REQUEST]);

        expect(() =>
            parseMandorDocument(text.replace('formatVersion: 1', 'formatVersion: 2'), 'sync'),
        ).toThrow(FormatVersionError);
        expect(
            firstProblem(text.replace('formatVersion: 1', 'formatVersion: 1.5'), 'sync'),
        ).toMatch(/^formatVersion: /u);
    });

    it('says a file of a later version is a workspace file, not a repo', () => {
        const text = withItems('sync', [REQUEST]).replace('formatVersion: 1', 'formatVersion: 2');

        expect(() => parseMandorDocument(text, 'sync')).toThrow(
            `Workspace file format 2 is newer than this version reads (${String(BUNDLE_FORMAT)})`,
        );
    });

    it('refuses a version written as text, or left out, at the version', () => {
        const text = withItems('sync', [REQUEST]);

        expect(
            firstProblem(text.replace('formatVersion: 1', 'formatVersion: "1"'), 'sync'),
        ).toMatch(/^formatVersion: /u);
        expect(firstProblem(text.replace('formatVersion: 1\n', ''), 'sync')).toMatch(
            /^formatVersion: /u,
        );
    });

    it('ignores the connections of a file of Request, which has none to open', () => {
        const text = textOf('sync', { connections: [CONNECTION, 7] });

        expect(parseMandorDocument(text, 'sync').connections).toEqual([]);
    });

    it('keeps the connections of a file of Realtime, and refuses one that is not a connection', () => {
        const bad = { ...CONNECTION, url: 'https://example.com' };

        expect(
            parseMandorDocument(textOf('async', { connections: [CONNECTION] }), 'async')
                .connections,
        ).toHaveLength(1);
        expect(firstProblem(textOf('async', { connections: [bad] }), 'async')).toMatch(
            /^connections\.0\.url: /u,
        );
    });

    it('ignores a key it does not know and carries every key a body has, the unknown ones too', () => {
        const body = { url: '{{baseUrl}}/pets', later: { kept: true } };
        const text = stringify({
            ...parse(withItems('sync', [{ ...REQUEST, body, later: 1 }])),
            later: 'x',
            workspace: { name: 'Tienda', later: 1 },
        });

        const read = parseMandorDocument(text, 'sync');

        expect(read.collections[0]?.items[0]?.body).toEqual(body);
    });

    it('does not fill a body with defaults: what lands on the disk is what the file said', () => {
        const read = parseMandorDocument(withItems('sync', [REQUEST]), 'sync');

        expect(read.collections[0]?.items[0]?.body).toEqual({ url: '{{baseUrl}}/pets' });
    });

    it('still says the file is of the other app once it meets its own contract', () => {
        expect(() => parseMandorDocument(withItems('sync', [REQUEST]), 'async')).toThrow(
            ImportOtherAppError,
        );
    });
});
