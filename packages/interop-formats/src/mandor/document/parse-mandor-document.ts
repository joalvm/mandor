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

/** The file as an app reads it: Request has no connections, so a file of it that lists some leaves them out. */
const ROOT_KEPT: Record<WorkspaceKind, (root: Root) => Root> = {
    sync: (root) =>
        Object.fromEntries(Object.entries(root).filter(([key]) => key !== 'connections')),
    async: (root) => root,
};

/**
 * Only a whole number past the one this build writes is a newer file, which updating reads. Any
 * other value that is no version, a number or not, is for the contract to refuse at the version.
 */
function assertNotNewer(version: unknown): void {
    if (typeof version === 'number' && Number.isInteger(version) && version > BUNDLE_FORMAT) {
        throw new FormatVersionError(version, BUNDLE_FORMAT, 'workspace-file');
    }
}

/** The file as a schema reads it, or its refusal: each thing wrong, where the text has it. */
function readAs<T>(schema: z.ZodType<T>, text: string, root: Root): T {
    const read = schema.safeParse(root);

    if (!read.success) {
        const located = mandorProblems(text, read.error.issues);

        throw new MandorParseError(located.map(problemLine), located);
    }

    return read.data;
}

/**
 * The text of a workspace bundle, read and checked whole. A newer format is refused and named. The
 * file has to meet the contract of its app: the kinds of item it opens, and the body of each, as
 * the disk reads them. Once it does, it is read as it is written, so a body keeps every key it
 * carries, the ones a later release added included. A bundle of the other app is refused too,
 * since its items would have no tab here.
 */
export function parseMandorDocument(text: string, app: WorkspaceKind): WorkspaceBundle {
    const root = documentRootOf(text);

    if (root?.['mandor'] !== 'workspace') {
        throw notAWorkspace(text, root);
    }

    assertNotNewer(root['formatVersion']);

    const contract = readAs(workspaceDocumentSchema, text, root);

    if (contract.app !== app) {
        throw new ImportOtherAppError(contract.app, app);
    }

    return readAs(workspaceBundleSchema, text, ROOT_KEPT[app](root));
}
