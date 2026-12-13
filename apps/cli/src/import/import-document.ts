import { resolve } from 'node:path';

import {
    FormatInputError,
    type InteropFile,
    type InteropFormat,
    type InteropRead,
} from '@mandor/interop-core';
import { PICK_LIMITS, PickTooLargeError, readPicked } from '@mandor/store-fs';

import { UsageError } from '../cli/usage-error.js';

/**
 * An import lands in a workspace that is there, and brings a collection: what the icon of the
 * collections does in the window. A whole workspace is made in the window, not here.
 */
export const IMPORT_SCOPE = 'collection';

/** A document read: the format that recognized its files, and what it holds. */
export type ImportDocument = { format: InteropFormat; read: InteropRead };

const MIB = 1024 * 1024;

/** The limits of a pick, as the command says them. */
const LIMITS = `${String(PICK_LIMITS.fileBytes / MIB)} MiB a file and ${String(PICK_LIMITS.totalBytes / MIB)} MiB in all`;

/**
 * A path that cannot be read is the command written wrong once, not a failed import, and so is
 * one past what an import reads. A cut run stops in the middle of a folder, and ends as cut: with
 * the reason of its signal.
 */
async function filesAt(written: string, signal: AbortSignal): Promise<InteropFile[]> {
    try {
        return await readPicked([resolve(written)], { signal, onRead: () => undefined });
    } catch (error) {
        signal.throwIfAborted();

        if (error instanceof PickTooLargeError) {
            throw new UsageError(`import reads up to ${LIMITS}: "${written}" holds more.`);
        }

        throw new UsageError(`import cannot read "${written}".`);
    }
}

function labelsOf(formats: readonly InteropFormat[]): string {
    return formats
        .filter((format) => format.scopes.includes(IMPORT_SCOPE))
        .map(({ label }) => label)
        .join(', ');
}

/**
 * The first format of the app that recognizes the files, in the order the app asks them: the
 * same answer the window gives. A format that only makes whole workspaces is told by its name.
 */
function formatOf(
    formats: readonly InteropFormat[],
    files: readonly InteropFile[],
    app: string,
): InteropFormat {
    const format = formats.find((listed) => listed.sniff(files));

    if (format === undefined) {
        throw new UsageError(`${app} imports none of this. It imports ${labelsOf(formats)}.`);
    }

    if (!format.scopes.includes(IMPORT_SCOPE)) {
        throw new UsageError(
            `A ${format.label} document makes a workspace of its own: import it in ${app}.`,
        );
    }

    return format;
}

/** A document its format refuses is no command written wrong: it says every problem it found. */
async function readWith(
    format: InteropFormat,
    files: readonly InteropFile[],
): Promise<InteropRead> {
    const codec = await format.load();

    try {
        return await codec.read(files, IMPORT_SCOPE);
    } catch (error) {
        if (error instanceof FormatInputError) {
            throw new Error(
                `The ${format.label} document cannot be imported:\n  ${error.problems.join('\n  ')}`,
                { cause: error },
            );
        }

        throw error;
    }
}

/**
 * Reads the files and folders handed on the command line as one document of `app`: a folder is
 * all it holds, as when it is picked in the window. The parser loads only now.
 */
export async function importDocument(
    paths: readonly string[],
    formats: readonly InteropFormat[],
    app: string,
    signal: AbortSignal,
): Promise<ImportDocument> {
    if (paths.length === 0) {
        throw new UsageError('import takes the file, or the folder, of the document to import.');
    }

    const files = (await Promise.all(paths.map((path) => filesAt(path, signal)))).flat();
    const format = formatOf(formats, files, app);

    return { format, read: await readWith(format, files) };
}
