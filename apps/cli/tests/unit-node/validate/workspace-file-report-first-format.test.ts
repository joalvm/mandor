import { describe, expect, it } from 'vitest';

import { workspaceFileReport } from '../../../src/validate/workspace-file-report.js';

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
