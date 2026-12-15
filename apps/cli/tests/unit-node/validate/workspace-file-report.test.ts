import { describe, expect, it } from 'vitest';

import { workspaceFileReport } from '../../../src/validate/workspace-file-report.js';
import { corpusText } from '../support/workspace-corpus.js';

const UNKNOWN_KEYS = [
    ['revision', 4, 1],
    ['workspace.owner', 7, 5],
    ['collections.0.color', 10, 7],
    ['collections.0.items.0.pinned', 14, 13],
    ['collections.0.items.0.body.lastSeen', 17, 17],
    ['collections.0.items.0.body.auth.scheme', 21, 21],
    ['collections.0.items.0.body.examples.0.cookies.0.partitioned', 32, 29],
] as const;

const OLD_FORMAT = 'mandor: workspace\nformatVersion: 1\napp: sync\nworkspace:\n    name: Old\n';

describe('workspaceFileReport', () => {
    it('says a file that meets the contract is valid, with its version and its app', () => {
        expect(workspaceFileReport(corpusText('valid/minimal-sync.mandor.yaml'), false)).toEqual({
            reportVersion: 1,
            valid: true,
            formatVersion: 2,
            app: 'sync',
            problems: [],
        });
        expect(
            workspaceFileReport(corpusText('valid/minimal-async.mandor.yaml'), false),
        ).toMatchObject({
            valid: true,
            app: 'async',
        });
    });

    it('finds nothing to say of a complete file each app writes', () => {
        expect(
            workspaceFileReport(corpusText('valid/complete-sync.mandor.yaml'), true).problems,
        ).toEqual([]);
        expect(
            workspaceFileReport(corpusText('valid/complete-async.mandor.yaml'), true).problems,
        ).toEqual([]);
    });

    it('warns of every key the contract does not list, at the key, and stays valid', () => {
        const report = workspaceFileReport(corpusText('valid/unknown-keys.mandor.yaml'), false);

        expect(report.valid).toBe(true);
        expect(report.problems.map(({ severity }) => severity)).toEqual(
            UNKNOWN_KEYS.map(() => 'warning'),
        );
        expect(report.problems.map(({ path, line, column }) => [path, line, column])).toEqual(
            UNKNOWN_KEYS,
        );
        expect(report.problems[0]?.message).toMatch(/^Unknown key/u);
    });

    it('makes the same findings errors under strict, and the file invalid', () => {
        const lenient = workspaceFileReport(corpusText('valid/unknown-keys.mandor.yaml'), false);
        const strict = workspaceFileReport(corpusText('valid/unknown-keys.mandor.yaml'), true);

        expect(strict.valid).toBe(false);
        expect(strict.problems).toEqual(
            lenient.problems.map((problem) => ({ ...problem, severity: 'error' })),
        );
    });

    it('warns of a key that belongs to the other app, which this one never reads', () => {
        const text = `${corpusText('valid/minimal-sync.mandor.yaml')}connections: []\n`;

        expect(workspaceFileReport(text, false).problems.map(({ path }) => path)).toEqual([
            'connections',
        ]);
    });

    it('reads a file of the first format as it always was and tells it is never written', () => {
        expect(workspaceFileReport(OLD_FORMAT, true)).toEqual({
            reportVersion: 1,
            valid: true,
            formatVersion: 1,
            app: 'sync',
            problems: [
                {
                    severity: 'warning',
                    path: 'formatVersion',
                    message: 'format 1: read, never written',
                    line: 2,
                    column: 16,
                },
            ],
        });
    });

    it('puts each problem of a file the contract refuses where it is, as an error', () => {
        const report = workspaceFileReport(
            corpusText('invalid/item-kind-unknown.mandor.yaml'),
            false,
        );

        expect(report).toMatchObject({ valid: false, formatVersion: 2, app: 'sync' });
        expect(report.problems).toHaveLength(1);
        expect(report.problems[0]).toMatchObject({
            severity: 'error',
            path: 'collections.0.items.0.kind',
            line: 9,
            column: 19,
        });
    });

    it('names a version this build does not read at the version, and still tells which it is', () => {
        const report = workspaceFileReport(
            corpusText('invalid/format-version-newer.mandor.yaml'),
            false,
        );

        expect(report).toMatchObject({ valid: false, formatVersion: 3, app: 'sync' });
        expect(report.problems).toEqual([
            {
                severity: 'error',
                path: 'formatVersion',
                message: 'Workspace file format 3 is newer than this version reads (2)',
                line: 2,
                column: 16,
            },
        ]);
    });

    it('does not take a version written as text for a number, and an app Mandor lacks for one', () => {
        const text = workspaceFileReport(
            corpusText('invalid/format-version-text.mandor.yaml'),
            false,
        );
        const web = workspaceFileReport(corpusText('invalid/app-unknown.mandor.yaml'), false);

        expect(text).toMatchObject({ valid: false, formatVersion: null, app: 'sync' });
        expect(text.problems[0]).toMatchObject({ path: 'formatVersion', line: 2, column: 16 });
        expect(web).toMatchObject({ valid: false, formatVersion: 2, app: null });
        expect(web.problems[0]).toMatchObject({ path: 'app', line: 3, column: 6 });
    });

    it('puts the place a file stops reading as YAML, with no field', () => {
        const report = workspaceFileReport(
            corpusText('invalid/yaml-unreadable.mandor.yaml'),
            false,
        );

        expect(report).toMatchObject({ valid: false, formatVersion: null, app: null });
        expect(report.problems).toHaveLength(1);
        expect(report.problems[0]).toMatchObject({
            severity: 'error',
            path: '',
            line: 5,
            column: 1,
        });
        expect(report.problems[0]?.message).toMatch(/^The file is not valid YAML: /u);
    });

    it('puts a file that is no workspace on its first line with no field', () => {
        const none = { severity: 'error', path: '', line: 1, column: 1 };

        for (const text of ['hello: world\n', '']) {
            const report = workspaceFileReport(text, false);

            expect(report).toMatchObject({ valid: false, formatVersion: null, app: null });
            expect(report.problems).toEqual([
                { ...none, message: 'This is not a Mandor workspace file' },
            ]);
        }
    });
});

describe('an old GraphQL body (workspaceFileReport)', () => {
    const text = [
        'mandor: workspace',
        'formatVersion: 2',
        'app: sync',
        'workspace:',
        '    name: Old',
        'collections:',
        '    - name: Pets',
        '      items:',
        '          - kind: request',
        '            name: Pets',
        '            body:',
        '                method: POST',
        '                url: https://api.test/graphql',
        '                body:',
        '                    type: graphql',
        '                    query: "{ pets { id } }"',
        '                    typo: 1',
        '',
    ].join('\n');

    it('warns of a key it has besides its operation, which the conversion leaves behind', () => {
        expect(workspaceFileReport(text, false)).toMatchObject({
            valid: true,
            problems: [
                {
                    severity: 'warning',
                    path: 'collections.0.items.0.body.body.typo',
                    line: 17,
                    column: 21,
                },
            ],
        });
    });

    it('makes that key an error under strict', () => {
        expect(workspaceFileReport(text, true)).toMatchObject({
            valid: false,
            problems: [{ severity: 'error', path: 'collections.0.items.0.body.body.typo' }],
        });
    });
});

describe('a file of the first format (workspaceFileReport)', () => {
    const text = [
        'mandor: workspace',
        'formatVersion: 1',
        'app: sync',
        'workspace:',
        '    name: Old',
        'collections:',
        '    - name: Pets',
        '      items:',
        '          - kind: request',
        '            name: Fine',
        '            body:',
        '                url: https://api.test/pets',
        '      folders:',
        '          - name: Broken',
        '            items:',
        '                - kind: request',
        '                  name: Number',
        '                  body:',
        '                      url: 5',
        '',
    ].join('\n');

    it('checks each item as the import does, and puts what it refuses where it is', () => {
        const report = workspaceFileReport(text, false);

        expect(report.valid).toBe(false);
        expect(report.problems).toEqual([
            expect.objectContaining({ severity: 'warning', path: 'formatVersion' }),
            expect.objectContaining({
                severity: 'error',
                path: 'collections.0.folders.0.items.0.body.url',
                line: 19,
                column: 28,
            }),
        ]);
    });

    /** The import leaves out an example with no name and joins the scripts an older Mandor kept apart. */
    it('checks the body the import writes, not the one the file holds', () => {
        const written = [
            'mandor: workspace',
            'formatVersion: 1',
            'app: sync',
            'workspace:',
            '    name: Old',
            'collections:',
            '    - name: Pets',
            '      items:',
            '          - kind: request',
            '            name: Kept',
            '            body:',
            '                url: https://api.test/pets',
            '                examples:',
            '                    - status: 200',
            '                scripts: 5',
            '                importedScripts: []',
            '',
        ].join('\n');

        expect(workspaceFileReport(written, false)).toMatchObject({
            valid: true,
            problems: [expect.objectContaining({ severity: 'warning', path: 'formatVersion' })],
        });
    });

    it('puts a problem of an example where the file has it, past the ones with no name', () => {
        const misplaced = [
            'mandor: workspace',
            'formatVersion: 1',
            'app: sync',
            'workspace:',
            '    name: Old',
            'collections:',
            '    - name: Pets',
            '      items:',
            '          - kind: request',
            '            name: Kept',
            '            body:',
            '                examples:',
            "                    - status: '200'",
            '                    - name: ok',
            '                      status: 5',
            '                      contentType: text/plain',
            '                      body: hi',
            '',
        ].join('\n');

        expect(workspaceFileReport(misplaced, false).problems).toEqual([
            expect.objectContaining({ severity: 'warning', path: 'formatVersion' }),
            expect.objectContaining({
                severity: 'error',
                path: 'collections.0.items.0.body.examples.1.status',
                line: 15,
            }),
        ]);
    });
});
