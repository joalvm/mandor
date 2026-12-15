import type { WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';
import { parse } from 'yaml';

import { mandorFormatFor } from '../../../src/index.js';
import { keyedChanges } from './keyed-differences.js';
import { withoutSecretValues } from './without-secrets.js';

/**
 * A workspace written the way the format of Mandor leaves an app: the one document an import
 * takes. The e2e of each app seeds a run with it, so what it reads is what the format wrote and
 * not a hand-made file.
 */
export async function mandorTextOf(app: WorkspaceKind, data: WorkspaceData): Promise<string> {
    const codec = await mandorFormatFor(app).load();
    const [file, ...others] = codec.documentsOf(data);

    if (file === undefined || others.length > 0) {
        throw new Error('the format of Mandor writes one document for a workspace');
    }

    return codec.textOf(file.document);
}

/** The lists of a workspace the disk keeps one file per entry of, in no order of its own. */
const UNORDERED = ['connections', 'environments', 'docs', 'graphqlSchemas'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** What tells an entry of those lists apart: its id, or the name of its file. */
function idOf(entry: unknown): string {
    const id = isRecord(entry) ? (entry['id'] ?? entry['name']) : undefined;

    return typeof id === 'string' ? id : '';
}

/** The document with each of those lists in the order of what tells its entries apart. */
function inOneOrder(document: unknown): unknown {
    if (!isRecord(document)) {
        return document;
    }

    const sorted = UNORDERED.map((list) => {
        const entries = document[list];

        return [
            list,
            Array.isArray(entries)
                ? entries.toSorted((a, b) => idOf(a).localeCompare(idOf(b)))
                : entries,
        ];
    });

    return { ...document, ...Object.fromEntries(sorted) };
}

function shortOf(value: unknown): string {
    const text = value === undefined ? 'nothing' : JSON.stringify(value);

    return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/**
 * Where what an app exports, after it imported the sample, says something else than the sample:
 * a field the import does not write to the disk shows here, the secret values aside. The lists
 * the disk keeps a file per entry of come back in the order the disk lists them, so both sides
 * are put in one order before they are compared.
 */
export async function exportedAgainstSample(
    app: WorkspaceKind,
    sample: WorkspaceData,
    exported: string,
): Promise<string[]> {
    const expected: unknown = parse(await mandorTextOf(app, withoutSecretValues(sample)));

    return keyedChanges(inOneOrder(expected), inOneOrder(parse(exported))).map(
        ({ path, was, now }) => `${path}  ${shortOf(was)} => ${shortOf(now)}`,
    );
}
