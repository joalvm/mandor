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

import { AsyncapiParseError } from '../../../src/asyncapi/document/asyncapi-parse-error.js';
import { BrunoParseError } from '../../../src/bruno/document/bruno-parse-error.js';
import { HarParseError } from '../../../src/har/document/har-parse-error.js';
import { InsomniaParseError } from '../../../src/insomnia/document/insomnia-parse-error.js';
import { MandorParseError } from '../../../src/mandor/document/mandor-parse-error.js';
import { OpenapiParseError } from '../../../src/openapi/document/openapi-parse-error.js';
import { PostmanParseError } from '../../../src/postman/document/postman-parse-error.js';
import { mandorFormatFor } from '../../../src/index.js';
import { ALL_FORMATS, type FormatEntry } from '../all-formats.js';
import { brokenFilesOf } from './broken-text.js';
import { scopeOf } from './read-back.js';
import { seedOf } from './seeded-random.js';

type ErrorClass = abstract new (...args: never[]) => Error;

/** The variants of damage each input takes, the same on every run. */
const VARIANTS = 40;

/** The apps a workspace file can be opened in. */
const WORKSPACE_APPS = ['sync', 'async'] as const;

const TESTS = fileURLToPath(new URL('../../', import.meta.url));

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

export type BrokenInput = {
    label: string;
    format: InteropFormat;
    folder: string;
    files: InteropFile[];
};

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
export async function strayOf(input: BrokenInput, variant: Variant): Promise<string[]> {
    const codec = await input.format.load();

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

type Variant = { name: string; files: InteropFile[] };

type Resaving = readonly [string, (files: readonly InteropFile[]) => InteropFile[]];

/** What is done to a file that is not damage: how another editor or another system saves it. */
export const RESAVED: readonly Resaving[] = [
    ['a byte order mark in front', withBom],
    ['the line ends of Windows', withCrlf],
];

/** The formats the table of refusals names: each one has its own file of tests. */
export function refusingFormats(): string[] {
    return Object.keys(REFUSALS).sort();
}

function entryOf(folder: string): FormatEntry {
    const entry = ALL_FORMATS.find((candidate) => candidate.folder === folder);

    if (entry === undefined) {
        throw new Error(`no format of the package lives in ${folder}`);
    }

    return entry;
}

/**
 * How many files read the inputs of a format when one file of them is slower than the rest: the
 * inputs of AsyncAPI parse for seconds each, and the four together kept a worker busy for longer
 * than any other file of the package.
 */
const PARTS: Readonly<Record<string, number>> = { asyncapi: 4 };

/** How many files read the inputs of a format. */
function partsOf(folder: string): number {
    return PARTS[folder] ?? 1;
}

/** The files of tests the formats ask for, by name: one per format, or one per part of it. */
export function brokenInputFiles(): string[] {
    return ALL_FORMATS.flatMap(({ folder }) => {
        const parts = partsOf(folder);

        return parts === 1
            ? [`broken-input-${folder}.test.ts`]
            : Array.from(
                  { length: parts },
                  (_, index) => `broken-input-${folder}-${String(index + 1)}.test.ts`,
              );
    }).sort();
}

/** The files of tests in this folder that read broken inputs, by name. */
export function brokenInputFilesOnDisk(): string[] {
    return readdirSync(fileURLToPath(new URL('../', import.meta.url)))
        .filter((name) => name.startsWith('broken-input-') && name.endsWith('.test.ts'))
        .sort();
}

/**
 * The inputs of one format, each read as the fixtures of its folder give them, or the ones of one
 * part of them: input `n` goes to part `n % parts`. A file of tests for each format, or for each
 * part of one, lets the runner spread them over its workers: one file with all of them kept a
 * single worker busy for as long as the seven together take.
 */
export function brokenInputsOf(folder: string, part = 1): BrokenInput[] {
    const parts = partsOf(folder);
    const inputs = inputsOf(entryOf(folder)).filter((_, index) => index % parts === part - 1);

    if (part < 1 || part > parts || inputs.length === 0) {
        throw new Error(`${folder} has no part ${String(part)} of ${String(parts)} to read`);
    }

    return inputs;
}

/** The variants of damage an input takes: the same on every run, drawn by the seed of its label. */
export function variantsOf(input: BrokenInput): Variant[] {
    return brokenFilesOf(input.files, VARIANTS, seedOf(input.label));
}

/** What an input reads as, and what it reads as when another editor or system saved it. */
export async function resavedRead(
    input: BrokenInput,
    resave: Resaving[1],
): Promise<{ plain: unknown; resaved: unknown }> {
    const codec = await input.format.load();

    return {
        plain: await outcomeOf(codec, input.format, input.files),
        resaved: await outcomeOf(codec, input.format, resave(input.files)),
    };
}
