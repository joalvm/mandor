import { documentRootOf, ImportOtherAppError } from '@mandor/interop-core';
import {
    FormatVersionError,
    BUNDLE_FORMAT,
    workspaceBundleSchema,
    workspaceDocumentSchema,
    type WorkspaceBundle,
    type WorkspaceKind,
} from '@mandor/schema';
import type { z } from 'zod';

import { MandorParseError } from './mandor-parse-error.js';
import { mandorProblems, problemLine, syntaxProblems } from './mandor-problems.js';

const NOT_A_WORKSPACE = 'This is not a Mandor workspace file';

type Root = Record<string, unknown>;

/** What reading a version of the file comes to: the bundle, or what the file got wrong. */
type Reading =
    { ok: true; bundle: WorkspaceBundle } | { ok: false; issues: readonly z.core.$ZodIssue[] };

/**
 * The refusal of a text that is no workspace: where it stops reading as YAML, when that is why,
 * or that it reads and is not one. A text that read as JSON read: YAML is not asked about it.
 */
function notAWorkspace(text: string, root: Root | null): MandorParseError {
    const syntax = root === null ? syntaxProblems(text) : [];

    return syntax.length > 0
        ? new MandorParseError(syntax.map(problemLine), syntax)
        : new MandorParseError([NOT_A_WORKSPACE], []);
}

/** The first version is read as it always was: every kind of item, each body kept whole. */
function readLoosely(root: Root): Reading {
    const read = workspaceBundleSchema.safeParse(root);

    return read.success
        ? { ok: true, bundle: read.data }
        : { ok: false, issues: read.error.issues };
}

/** The file as an app reads it: Request has no connections, so a file of it that lists some leaves them out. */
const ROOT_KEPT: Record<WorkspaceKind, (root: Root) => Root> = {
    sync: (root) =>
        Object.fromEntries(Object.entries(root).filter(([key]) => key !== 'connections')),
    async: (root) => root,
};

/**
 * From the second version on the file has to meet the contract of its app: the kinds of item it
 * opens, and the body of each, as the disk reads them. Once it does, it is read as it is written,
 * so a body keeps every key it carries, the ones a later release added included.
 */
function readByContract(root: Root): Reading {
    const contract = workspaceDocumentSchema.safeParse(root);

    if (!contract.success) {
        return { ok: false, issues: contract.error.issues };
    }

    return readLoosely(ROOT_KEPT[contract.data.app](root));
}

/**
 * How each version of the file is read. Adding a version without its reader does not compile: the
 * table has to name the one this build writes.
 */
const READERS = { 1: readLoosely, 2: readByContract } as const satisfies Record<
    number,
    (root: Root) => Reading
>;

type ReadableVersion = keyof typeof READERS;

/** A version this build reads: one of the table, which is every one up to the one it writes. */
function isReadable(version: number): version is ReadableVersion {
    return Object.hasOwn(READERS, version);
}

/**
 * Only a whole number past the one this build writes is a newer file, which updating reads. Any
 * other value that is no version, a number or not, goes to the current reader, which says what
 * is wrong with it at the version.
 */
function readerFor(version: unknown): (root: Root) => Reading {
    if (typeof version !== 'number') {
        return READERS[BUNDLE_FORMAT];
    }

    if (Number.isInteger(version) && version > BUNDLE_FORMAT) {
        throw new FormatVersionError(version, BUNDLE_FORMAT, 'workspace-file');
    }

    return isReadable(version) ? READERS[version] : READERS[BUNDLE_FORMAT];
}

/**
 * The text of a workspace bundle, read and checked whole. Every version up to the one this build
 * writes is read; a newer one, or one that never existed, is refused and named. A bundle of
 * the other app is refused too, since its items would have no tab here.
 */
export function parseMandorDocument(text: string, app: WorkspaceKind): WorkspaceBundle {
    const root = documentRootOf(text);

    if (root?.['mandor'] !== 'workspace') {
        throw notAWorkspace(text, root);
    }

    const reading = readerFor(root['formatVersion'])(root);

    if (!reading.ok) {
        const located = mandorProblems(text, reading.issues);

        throw new MandorParseError(located.map(problemLine), located);
    }

    if (reading.bundle.app !== app) {
        throw new ImportOtherAppError(reading.bundle.app, app);
    }

    return reading.bundle;
}
