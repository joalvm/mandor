import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    ImportOtherAppError,
    type InteropCodec,
    type InteropFile,
    type InteropFormat,
} from '@mandor/interop-core';
import { FormatVersionError } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { AsyncapiParseError } from '../../src/asyncapi/document/asyncapi-parse-error.js';
import { BrunoParseError } from '../../src/bruno/document/bruno-parse-error.js';
import { HarParseError } from '../../src/har/document/har-parse-error.js';
import { InsomniaParseError } from '../../src/insomnia/document/insomnia-parse-error.js';
import { MandorParseError } from '../../src/mandor/document/mandor-parse-error.js';
import { OpenapiParseError } from '../../src/openapi/document/openapi-parse-error.js';
import { PostmanParseError } from '../../src/postman/document/postman-parse-error.js';
import { mandorFormatFor } from '../../src/index.js';
import { ALL_FORMATS, type FormatEntry } from './all-formats.js';
import { brokenFilesOf } from './support/broken-text.js';
import { scopeOf } from './support/read-back.js';
import { seedOf } from './support/seeded-random.js';

type ErrorClass = abstract new (...args: never[]) => Error;

/** The variants of damage each input takes, the same on every run. */
const VARIANTS = 40;

/** The apps a workspace file can be opened in. */
const WORKSPACE_APPS = ['sync', 'async'] as const;

const TESTS = fileURLToPath(new URL('../', import.meta.url));

/**
 * What each format refuses to read with: the error it names for a file it cannot read, and the
 * ones its contract names besides, such as a workspace of the other app or of a version to come.
 */
const REFUSALS: Readonly<Record<string, readonly ErrorClass[]>> = {
    asyncapi: [AsyncapiParseError],
    bruno: [BrunoParseError],
    har: [HarParseError],
    insomnia: [InsomniaParseError],
    mandor: [MandorParseError, FormatVersionError, ImportOtherAppError],
    openapi: [OpenapiParseError],
    postman: [PostmanParseError],
};

/** The folders of fixtures that are a collection of many files, and are read together. */
const TREES: Readonly<Record<string, readonly string[]>> = { bruno: ['bru', 'oc'] };

type BrokenInput = { label: string; format: InteropFormat; folder: string; files: InteropFile[] };

function fixtureDirOf(folder: string): string {
    return join(TESTS, folder, 'fixtures');
}

/** Every file under a folder, each by the path that leads to it from there, as an import reads a folder. */
function treeOf(directory: string): InteropFile[] {
    return readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => {
            const path = join(entry.parentPath, entry.name);

            return { path: path.slice(directory.length + 1), text: readFileSync(path, 'utf8') };
        });
}

type Reader = { format: InteropFormat; app: string };

/** A format as it reads, or one for each app when the workspace file is bound to the app that opens it. */
function readersOf(entry: FormatEntry): Reader[] {
    return entry.folder === 'mandor'
        ? WORKSPACE_APPS.map((app) => ({ format: mandorFormatFor(app), app: ` as ${app}` }))
        : [{ format: entry.format, app: '' }];
}

function inputsOf(entry: FormatEntry): BrokenInput[] {
    const dir = fixtureDirOf(entry.folder);
    const single = entry.fixtures.map((name) => ({
        name,
        files: [{ path: name, text: readFileSync(join(dir, name), 'utf8') }],
    }));
    const trees = (TREES[entry.folder] ?? []).map((name) => ({
        name,
        files: treeOf(join(dir, name)),
    }));

    return readersOf(entry).flatMap(({ format, app }) =>
        [...single, ...trees].map(({ name, files }) => ({
            label: `${entry.folder} ${name}${app}`,
            format,
            folder: entry.folder,
            files,
        })),
    );
}

const INPUTS = ALL_FORMATS.flatMap(inputsOf);

/** What a read ends in, apart from what it was read from: a refusal is told by its name, not by the place it points at. */
async function outcomeOf(
    codec: InteropCodec,
    format: InteropFormat,
    files: readonly InteropFile[],
): Promise<unknown> {
    try {
        return withoutSourceIds(await codec.read(files, scopeOf(format)));
    } catch (error) {
        return error instanceof Error ? { refused: error.name } : { refused: String(error) };
    }
}

/**
 * A value without the `sourceId` of what it holds. A document is told by its text, byte for byte,
 * and a byte order mark or a line end is what changes the text and nothing it says.
 */
function withoutSourceIds(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(withoutSourceIds);
    }

    if (typeof value !== 'object' || value === null) {
        return value;
    }

    return Object.fromEntries(
        Object.entries(value)
            .filter(([key]) => key !== 'sourceId')
            .map(([key, inner]) => [key, withoutSourceIds(inner)]),
    );
}

/** What a variant ends in when it is not a read and not the refusal of its format: the line a person reads to find it. */
async function strayOf(
    codec: InteropCodec,
    input: BrokenInput,
    variant: { name: string; files: InteropFile[] },
): Promise<string[]> {
    try {
        await codec.read(variant.files, scopeOf(input.format));

        return [];
    } catch (error) {
        const refusals = REFUSALS[input.folder] ?? [];

        return refusals.some((refusal) => error instanceof refusal)
            ? []
            : [`${variant.name} -> ${String(error)}`];
    }
}

function withBom(files: readonly InteropFile[]): InteropFile[] {
    return files.map((file) => ({ ...file, text: `\uFEFF${file.text}` }));
}

function withCrlf(files: readonly InteropFile[]): InteropFile[] {
    return files.map((file) => ({
        ...file,
        text: file.text.replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'),
    }));
}

type Resaving = readonly [string, (files: readonly InteropFile[]) => InteropFile[]];

/** What is done to a file that is not damage: how another editor or another system saves it. */
const RESAVED: readonly Resaving[] = [
    ['a byte order mark in front', withBom],
    ['the line ends of Windows', withCrlf],
];

describe('what a format refuses to read with', () => {
    it('is named for every format of the package', () => {
        expect(Object.keys(REFUSALS).sort()).toEqual(
            ALL_FORMATS.map((entry) => entry.folder).sort(),
        );
    });
});

describe.each(INPUTS)('$label', (input) => {
    // One case per variant: the forty of a large input took thirty seconds as one case, against
    // the timeout of any case. The same variants, drawn by the same seed.
    const variants = brokenFilesOf(input.files, VARIANTS, seedOf(input.label));

    it.each(variants)(
        'is read, or refused with the error of its format, with $name',
        async (variant) => {
            const codec = await input.format.load();

            expect(await strayOf(codec, input, variant)).toEqual([]);
        },
    );

    it.each(RESAVED)('is read the same with %s', async (_name, resave) => {
        const codec = await input.format.load();
        const plain = await outcomeOf(codec, input.format, input.files);

        expect(await outcomeOf(codec, input.format, resave(input.files))).toEqual(plain);
    });
});
