import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { EXIT_CODE } from '../../../src/cli/exit-code.js';
import { runMandor } from '../../../src/cli/run-mandor.js';
import { VALIDATE_USAGE } from '../../../src/cli/usage.js';
import { type CliFixture, startCliFixture } from '../support/cli-fixture.js';
import { type TestIo, testIo } from '../support/test-io.js';
import { corpusCases, corpusText } from '../support/workspace-corpus.js';

/** What `--json` prints: one shape, for a program to read. */
const Report = z.strictObject({
    reportVersion: z.literal(1),
    valid: z.boolean(),
    formatVersion: z.number().nullable(),
    app: z.enum(['sync', 'async']).nullable(),
    problems: z.array(
        z.strictObject({
            severity: z.enum(['error', 'warning']),
            path: z.string(),
            message: z.string(),
            line: z.number().int().positive(),
            column: z.number().int().positive(),
        }),
    ),
});

let folder: string;

beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'mandor-validate-'));
});

afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
});

async function run(...argv: string[]): Promise<TestIo & { code: number }> {
    const ran = testIo(argv);

    return { ...ran, code: await runMandor(ran.io) };
}

async function written(name: string, text: string): Promise<string> {
    const path = join(folder, name);

    await writeFile(path, text);

    return path;
}

describe('mandor validate', () => {
    describe.each(corpusCases())('the corpus file $file', (given) => {
        it('exits as the corpus says and starts its first problem where it says', async () => {
            const { code, out } = await run('validate', given.path, '--json');
            const report = Report.parse(JSON.parse(out.text()));

            expect(code).toBe(given.valid ? EXIT_CODE.passed : EXIT_CODE.failed);
            expect(report.valid).toBe(given.valid);

            if (!given.valid) {
                expect(report.problems[0]?.path).toBe(given.problemAt);
            }
        });
    });

    it.each(['valid/complete-sync.mandor.yaml', 'valid/complete-async.mandor.yaml'])(
        'finds nothing to say of %s, a complete file an app writes, not even a warning',
        async (file) => {
            const path = await written('complete.mandor.yaml', corpusText(file));
            const { code, out } = await run('validate', path, '--strict', '--json');

            expect(code).toBe(EXIT_CODE.passed);
            expect(Report.parse(JSON.parse(out.text())).problems).toEqual([]);
        },
    );

    it('prints a line per problem with where it is, and a summary, and exits 1 on an error', async () => {
        const path = await written(
            'kind.mandor.yaml',
            corpusText('invalid/item-kind-unknown.mandor.yaml'),
        );
        const { code, out, err } = await run('validate', path);
        const [problem, summary, end] = out.text().split('\n');

        expect(code).toBe(EXIT_CODE.failed);
        expect(problem).toContain(`${path}:9:19  error  collections.0.items.0.kind  `);
        expect(summary).toBe(`${path} has 1 error.`);
        expect(end).toBe('');
        expect(err.text()).toBe('');
    });

    it('names the id two entries share, and the line of the second, and exits 1', async () => {
        const path = await written(
            'docs.mandor.yaml',
            corpusText('invalid/doc-name-repeated.mandor.yaml'),
        );
        const { code, out } = await run('validate', path);
        const [problem, summary] = out.text().split('\n');

        expect(code).toBe(EXIT_CODE.failed);
        expect(problem).toContain(
            `${path}:9:13  error  docs.1.name  "notes.md" is used by two docs`,
        );
        expect(summary).toBe(`${path} has 1 error.`);
    });

    it('lets an unknown key through with a warning, and refuses it under --strict', async () => {
        const path = await written(
            'keys.mandor.yaml',
            corpusText('valid/unknown-keys.mandor.yaml'),
        );
        const lenient = await run('validate', path);
        const strict = await run('validate', path, '--strict');

        expect(lenient.code).toBe(EXIT_CODE.passed);
        expect(lenient.out.text()).toContain(`${path}:4:1  warning  revision  Unknown key`);
        expect(lenient.out.text()).toContain(`${path} is valid, with 7 warnings.`);
        expect(strict.code).toBe(EXIT_CODE.failed);
        expect(strict.out.text()).toContain(`${path}:4:1  error  revision  Unknown key`);
        expect(strict.out.text()).toContain(`${path} has 7 errors.`);
    });

    it('prints a JSON document of the shape it promises, and nothing else', async () => {
        const path = await written(
            'min.mandor.yaml',
            corpusText('valid/minimal-async.mandor.yaml'),
        );
        const { code, out, err } = await run('validate', path, '--json');

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toBe(
            `${JSON.stringify(
                { reportVersion: 1, valid: true, formatVersion: 1, app: 'async', problems: [] },
                null,
                2,
            )}\n`,
        );
        expect(err.text()).toBe('');
    });

    it('prints its help, and exits 0', async () => {
        const { code, out } = await run('validate', '--help');

        expect(code).toBe(EXIT_CODE.passed);
        expect(out.text()).toBe(VALIDATE_USAGE);
    });

    it.each([
        ['no file', [], /^error: validate takes one file/mu],
        ['two files', ['a.yaml', 'b.yaml'], /^error: validate takes one file/mu],
        ['an option it lacks', ['--lenient', 'a.yaml'], /^error: Unknown option '--lenient'/mu],
    ])(
        'is a command written wrong with %s: it exits 2 and points at its help',
        async (_name, args, message) => {
            const { code, err } = await run('validate', ...args);

            expect(code).toBe(EXIT_CODE.usage);
            expect(err.text()).toMatch(message);
            expect(err.text()).toMatch(/Run "mandor validate --help" for its options\.\n$/u);
        },
    );

    it('exits 2 for a file that is not there, and for a folder, which it does not read', async () => {
        const missing = await run('validate', join(folder, 'missing.mandor.yaml'));
        const inside = join(folder, 'inside');

        await mkdir(inside);

        const folderGiven = await run('validate', inside);

        expect(missing.code).toBe(EXIT_CODE.usage);
        expect(missing.err.text()).toContain('validate cannot read');
        expect(folderGiven.code).toBe(EXIT_CODE.usage);
        expect(folderGiven.err.text()).toContain(
            `validate takes a file, and "${inside}" is not one`,
        );
    });

    it('exits as cancelled when it was cut before it read the file', async () => {
        const path = await written('min.mandor.yaml', corpusText('valid/minimal-sync.mandor.yaml'));
        const ran = testIo(['validate', path], { signal: AbortSignal.abort() });

        expect(await runMandor(ran.io)).toBe(EXIT_CODE.cancelled);
        expect(ran.out.text()).toBe('');
    });
});

describe('mandor validate on a machine with its origins', () => {
    let fixture: CliFixture;

    beforeEach(async () => {
        fixture = await startCliFixture();
    });

    afterEach(async () => {
        await fixture.stop();
    });

    /** Every path under a folder, so a file written or removed shows. */
    async function listing(root: string): Promise<string[]> {
        return (await readdir(root, { recursive: true })).toSorted();
    }

    it('sends nothing to the url a request names, and writes nothing anywhere', async () => {
        const path = await written(
            'net.mandor.yaml',
            [
                'mandor: workspace',
                'formatVersion: 1',
                'app: sync',
                'workspace:',
                '    name: Net',
                'collections:',
                '    - name: Pets',
                '      items:',
                '          - kind: request',
                '            name: List pets',
                '            body:',
                `                url: '${fixture.origin}/pets'`,
                '',
            ].join('\n'),
        );
        const before = [
            await listing(folder),
            await listing(fixture.root),
            await listing(fixture.appData),
        ];
        const ran = testIo(['validate', path], { appData: fixture.appData });

        expect(await runMandor(ran.io)).toBe(EXIT_CODE.passed);
        expect(fixture.received).toEqual([]);
        expect([
            await listing(folder),
            await listing(fixture.root),
            await listing(fixture.appData),
        ]).toEqual(before);
    });
});
