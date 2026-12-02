import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { UsageError } from '../../../src/cli/usage-error.js';
import { reportPlan } from '../../../src/report/report-plan.js';
import { testIo } from '../support/test-io.js';

const { io, out } = testIo([]);

type Asked = { json?: boolean; reporters?: readonly string[]; out?: string | null };

function plan({ json = false, reporters = [], out: dir = null }: Asked = {}) {
    return reportPlan({ json, reporters, out: dir }, io);
}

describe('where the reports of a run go', () => {
    it('is the terminal on stdout, and no file, when nothing else is asked', () => {
        expect(plan()).toEqual({ terminal: out, documents: [] });
    });

    it('is one JSON document on stdout with --json, and no terminal beside it', () => {
        expect(plan({ json: true })).toEqual({
            terminal: null,
            documents: [{ reporter: 'json', path: null }],
        });
    });

    it('is every file in the folder of --out, the terminal still on stdout', () => {
        expect(plan({ out: 'reports' })).toEqual({
            terminal: out,
            documents: [
                { reporter: 'json', path: join('reports', 'mandor-results.json') },
                { reporter: 'junit', path: join('reports', 'mandor-junit.xml') },
            ],
        });
    });

    it('is only the files --reporter names, in a fixed order, beside the JSON of --json', () => {
        expect(plan({ json: true, reporters: ['junit'], out: 'reports' })).toEqual({
            terminal: null,
            documents: [
                { reporter: 'json', path: null },
                { reporter: 'junit', path: join('reports', 'mandor-junit.xml') },
            ],
        });
        expect(plan({ reporters: ['junit', 'json'], out: 'reports' }).documents).toEqual([
            { reporter: 'json', path: join('reports', 'mandor-results.json') },
            { reporter: 'junit', path: join('reports', 'mandor-junit.xml') },
        ]);
    });

    it.each([
        {
            asked: { reporters: ['junit'] },
            message: '--reporter names the files --out writes: pass --out <dir>.',
        },
        {
            asked: { reporters: ['html'], out: 'reports' },
            message: 'Unknown reporter "html". The reporters: json, junit.',
        },
        {
            asked: { reporters: ['terminal'], out: 'reports' },
            message: 'Unknown reporter "terminal". The reporters: json, junit.',
        },
    ])('refuses $asked.reporters before anything runs', ({ asked, message }) => {
        expect(() => plan(asked)).toThrow(new UsageError(message));
    });
});
