import { describe, expect, it } from 'vitest';

import type { ImportReport, ReportedEntry } from '../../../src/import/import-report.js';
import { importText } from '../../../src/import/import-text.js';
import { captured } from '../support/test-io.js';

function entry(fields: Partial<ReportedEntry> & Pick<ReportedEntry, 'name'>): ReportedEntry {
    return {
        class: 'add',
        place: 'item',
        route: `shop/${fields.name}`,
        outcome: 'written',
        degradations: [],
        ...fields,
    };
}

function report(fields: Partial<ImportReport> = {}): ImportReport {
    return {
        document: 'Shop',
        format: 'OpenAPI',
        workspace: { id: 'payments', name: 'Payments', app: 'request', origin: 'Local' },
        dryRun: false,
        entries: [],
        secretsWithoutValue: [],
        committed: true,
        ...fields,
    };
}

describe('the import told for a person', () => {
    it('says where the document went and how many entries of each class went in', () => {
        const text = importText(
            report({
                entries: [
                    entry({ name: 'Create order' }),
                    entry({ name: 'List orders', class: 'update' }),
                    entry({ name: 'Old', class: 'removal' }),
                    entry({
                        name: 'Mine',
                        class: 'update',
                        outcome: 'kept-out',
                        keptOut: 'edited',
                    }),
                ],
            }),
            captured(),
        );

        expect(text).toBe(
            'Imported "Shop" (OpenAPI) into Payments (Request) · Local\n' +
                '  1 added · 1 updated · 1 removed\n' +
                '  Kept out:\n' +
                '    Mine  edited since it was last imported: it stays as it is\n',
        );
    });

    it('tells every entry that needs a word, lined up, and what the person may do', () => {
        const text = importText(
            report({
                entries: [
                    entry({
                        name: 'Create order',
                        degradations: [
                            { code: 'bodyModeUnsupported', values: { mode: 'graphql' } },
                            { code: 'noServer', values: {} },
                        ],
                    }),
                    entry({
                        name: 'Gone',
                        class: 'removal',
                        outcome: 'kept-out',
                        keptOut: 'not-pruned',
                    }),
                    entry({ name: 'Socket', outcome: 'kept-out', keptOut: 'leftOutConnections' }),
                    entry({ name: 'Taken', outcome: 'kept-out', keptOut: 'conflict' }),
                    entry({
                        name: 'Orders',
                        class: 'update',
                        outcome: 'failed',
                        error: 'folder-taken',
                    }),
                    entry({ name: 'Broken', outcome: 'failed', error: 'disk full' }),
                ],
                secretsWithoutValue: ['token', 'apiKey'],
                committed: false,
                commitError: 'git is not on this machine',
            }),
            captured(),
        );

        expect(text).toBe(
            'Imported "Shop" (OpenAPI) into Payments (Request) · Local\n' +
                '  1 added · 0 updated · 0 removed\n' +
                '  Kept out:\n' +
                '    Gone    no longer in the document: --prune removes it\n' +
                '    Socket  left out connections\n' +
                '    Taken   its place holds something that is not from this document\n' +
                '  Entered in part:\n' +
                '    Create order  body mode unsupported (mode: graphql)\n' +
                '    Create order  no server\n' +
                '  Not written:\n' +
                '    Orders  a folder made by hand holds its place\n' +
                '    Broken  disk full\n' +
                '  Secret values left out: token, apiKey. Fill them in Mandor.\n' +
                '  Written, not saved to the history: git is not on this machine\n',
        );
    });

    it('tells an edited removal as it tells an edited update: it stays, and nothing says update', () => {
        const text = importText(
            report({
                entries: [
                    entry({
                        name: 'Mine',
                        class: 'removal',
                        outcome: 'kept-out',
                        keptOut: 'edited',
                    }),
                ],
            }),
            captured(),
        );

        expect(text).toContain('    Mine  edited since it was last imported: it stays as it is\n');
        expect(text.split('Kept out:')[1]).not.toMatch(/update/u);
    });

    it('counts what the document left as it was apart, after the rest, and not as updated', () => {
        const text = importText(
            report({
                entries: [
                    entry({ name: 'Create order' }),
                    entry({ name: 'List orders', class: 'update' }),
                    entry({ name: 'Same', class: 'update', outcome: 'unchanged' }),
                    entry({ name: 'Same too', class: 'update', outcome: 'unchanged' }),
                ],
            }),
            captured(),
        );

        expect(text).toBe(
            'Imported "Shop" (OpenAPI) into Payments (Request) · Local\n' +
                '  1 added · 1 updated · 0 removed · 2 unchanged\n',
        );
    });

    it('tells a document that changed nothing as just that, with nothing added or updated', () => {
        const output = captured();
        const text = importText(
            report({
                dryRun: true,
                committed: false,
                entries: [
                    entry({ name: 'Same', class: 'update', outcome: 'unchanged' }),
                    entry({ name: 'Same too', class: 'update', outcome: 'unchanged' }),
                ],
            }),
            output,
        );

        expect(text).toContain('  0 added · 0 updated · 0 removed · 2 unchanged\n');
        expect(output.tones).toContainEqual(['dim', '2 unchanged']);
        expect(text).not.toContain('Kept out');
    });

    it('says nothing of unchanged when no entry was left as it was', () => {
        const output = captured();

        expect(importText(report({ entries: [entry({ name: 'New' })] }), output)).not.toContain(
            'unchanged',
        );
    });

    it('says what it would do on a dry run, and that it wrote nothing', () => {
        const text = importText(
            report({
                dryRun: true,
                committed: false,
                entries: [entry({ name: 'New', outcome: 'would-write' })],
            }),
            captured(),
        );

        expect(text).toBe(
            'Would import "Shop" (OpenAPI) into Payments (Request) · Local\n' +
                '  1 added · 0 updated · 0 removed\n' +
                '  Nothing was written: --dry-run.\n',
        );
    });

    it('paints the counts by what they did and what went wrong in red', () => {
        const output = captured();

        importText(
            report({ entries: [entry({ name: 'Broken', outcome: 'failed', error: 'disk full' })] }),
            output,
        );

        expect(output.tones).toEqual(
            expect.arrayContaining([
                ['bold', 'Payments'],
                ['green', '0 added'],
                ['cyan', '0 updated'],
                ['yellow', '0 removed'],
                ['red', 'Not written:'],
            ]),
        );
    });
});
