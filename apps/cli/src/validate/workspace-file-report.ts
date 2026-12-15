import { documentRootOf, isRecord } from '@mandor/interop-core';
import {
    bundleItemBody,
    MandorParseError,
    type MandorProblem,
    mandorProblems,
    parseMandorDocument,
} from '@mandor/interop-formats';
import {
    FormatVersionError,
    itemBodyIssue,
    withExamplesApart,
    workspaceDocumentSchema,
    type WorkspaceKind,
} from '@mandor/schema';

import { unknownKeys } from './unknown-keys.js';

/** How serious a problem is: an error makes the file invalid, a warning is only said. */
type Severity = 'error' | 'warning';

/** One thing to say of a file: where it is, which field, and what. */
export type FileProblem = {
    severity: Severity;
    /** The keys down to the field, dotted; empty for the file itself. */
    path: string;
    message: string;
    /** From 1, as an editor counts. */
    line: number;
    column: number;
};

/**
 * What `mandor validate` finds of a file, as `--json` prints it. `reportVersion` is the shape of
 * this report, and no number of the format: `formatVersion` is the one the file declares, and
 * `app` the one it says it is of, each empty when the file does not say.
 */
export type FileReport = {
    reportVersion: 1;
    valid: boolean;
    formatVersion: number | null;
    app: WorkspaceKind | null;
    problems: FileProblem[];
};

type Root = Record<string, unknown>;

const UNKNOWN_KEY = 'Unknown key: the format does not list it, so Mandor reads the file without it';
const FORMAT_ONE = 'format 1: read, never written';

/** What a file says of itself, when it says it as this build understands. */
function appOf(root: Root): WorkspaceKind | null {
    const app = root['app'];

    return app === 'sync' || app === 'async' ? app : null;
}

function versionOf(root: Root): number | null {
    const version = root['formatVersion'];

    return typeof version === 'number' ? version : null;
}

/** A refusal of the reader as the places it is at: the ones it located, or the file itself. */
function refusedAt(text: string, error: unknown): MandorProblem[] {
    if (error instanceof MandorParseError) {
        return error.located.length > 0
            ? [...error.located]
            : error.problems.map((message) => ({ path: '', message, line: 1, column: 1 }));
    }

    if (error instanceof FormatVersionError) {
        return mandorProblems(text, [{ path: ['formatVersion'], message: error.message }]);
    }

    throw error;
}

/** The keys down to a place of the file. */
type KeyPath = (string | number)[];

/** What an item gets wrong, at the keys down to it from the root of the file. */
type ItemIssue = { path: PropertyKey[]; message: string };

/** The first thing wrong with each item of a collection or a folder, at any depth below it. */
function itemIssuesIn(folder: unknown, path: KeyPath): ItemIssue[] {
    if (!isRecord(folder)) {
        return [];
    }

    const items = Array.isArray(folder['items']) ? folder['items'] : [];
    const folders = Array.isArray(folder['folders']) ? folder['folders'] : [];

    return [
        ...items.flatMap((item: unknown, index) => itemIssueAt(item, [...path, 'items', index])),
        ...folders.flatMap((inner: unknown, index) =>
            itemIssuesIn(inner, [...path, 'folders', index]),
        ),
    ];
}

/**
 * The import leaves out the examples with no name, so a place among the examples it writes is one
 * further on in the file: the place is told where the file has it.
 */
function placeInFile(body: Record<string, unknown>, place: PropertyKey[]): PropertyKey[] {
    const [head, first, at, ...rest] = place;
    const examples = body['examples'];

    if (
        head !== 'body' ||
        first !== 'examples' ||
        typeof at !== 'number' ||
        !Array.isArray(examples)
    ) {
        return place;
    }

    const named = examples.flatMap((example: unknown, index) =>
        isRecord(example) && typeof example['name'] === 'string' ? [index] : [],
    );

    return ['body', 'examples', named[at] ?? at, ...rest];
}

function itemIssueAt(item: unknown, path: KeyPath): ItemIssue[] {
    if (!isRecord(item) || typeof item['kind'] !== 'string' || !isRecord(item['body'])) {
        return [];
    }

    // What is checked is the body the import writes: scripts kept apart joined, examples filed.
    const body = item['body'];
    const issue = itemBodyIssue(item['kind'], withExamplesApart(bundleItemBody(body)));

    if (issue === undefined) {
        return [];
    }

    return [{ path: [...path, ...placeInFile(body, issue.path)], message: issue.message }];
}

/**
 * The first format is read as it always was, and no build writes it: the number is old, and each
 * item is checked as the import checks it before it writes one.
 */
function oldFormat(text: string, root: Root): FileProblem[] {
    const collections = Array.isArray(root['collections']) ? root['collections'] : [];
    const items = collections.flatMap((collection: unknown, index) =>
        itemIssuesIn(collection, ['collections', index]),
    );

    return [
        ...mandorProblems(text, [{ path: ['formatVersion'], message: FORMAT_ONE }]).map(
            (found): FileProblem => ({ severity: 'warning', ...found }),
        ),
        ...mandorProblems(text, items).map((found): FileProblem => ({
            severity: 'error',
            ...found,
        })),
    ];
}

/** The keys of a file the contract does not list: ignored by the apps, and an error only when asked. */
function unknownKeyProblems(text: string, root: Root, strict: boolean): FileProblem[] {
    const keys = unknownKeys(root, workspaceDocumentSchema.parse(root));
    const issues = keys.map((path) => ({ path, message: UNKNOWN_KEY, atKey: true }));

    return mandorProblems(text, issues).map((found) => ({
        severity: strict ? 'error' : 'warning',
        ...found,
    }));
}

/** What a file that was read still has to say, by the version it declares. */
const NOTES_OF_VERSION = new Map<
    number,
    (text: string, root: Root, strict: boolean) => FileProblem[]
>([
    [1, oldFormat],
    [2, unknownKeyProblems],
]);

/** What a file the reader accepted still has to say. */
function notesOf(text: string, root: Root, strict: boolean): FileProblem[] {
    const version = versionOf(root);

    return version === null ? [] : (NOTES_OF_VERSION.get(version)?.(text, root, strict) ?? []);
}

/** Every problem of the file: what the reader refuses as errors, or what it accepts but says. */
function problemsOf(text: string, root: Root, strict: boolean): FileProblem[] {
    try {
        parseMandorDocument(text, appOf(root) ?? 'sync');
    } catch (error) {
        return refusedAt(text, error).map((found) => ({ severity: 'error', ...found }));
    }

    return notesOf(text, root, strict);
}

/**
 * Whether a workspace file meets the format, and everything to say of it. It is read exactly as
 * the apps read it, by the same reader as the app the file says it is of, so what is valid here
 * is what imports; the keys the contract does not list are what the reader lets through without
 * a word. `strict` makes those an error.
 */
export function workspaceFileReport(text: string, strict: boolean): FileReport {
    // A file that does not read has nothing in it, and the reader says why it is no workspace.
    const root = documentRootOf(text) ?? {};
    const problems = problemsOf(text, root, strict);

    return {
        reportVersion: 1,
        valid: problems.every(({ severity }) => severity !== 'error'),
        formatVersion: versionOf(root),
        app: appOf(root),
        problems,
    };
}
