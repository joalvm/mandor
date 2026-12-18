import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

import { redactedText } from '@mandor/runner';

import type { CliIo } from '../cli/cli-io.js';
import { UsageError } from '../cli/usage-error.js';
import type { ExportFile } from './export-files.js';
import { STDOUT } from './export-options.js';

/** Whether a path is a folder that is there; one that cannot be asked about is no folder. */
async function isFolder(path: string): Promise<boolean> {
    try {
        return (await stat(path)).isDirectory();
    } catch {
        // Writing there says why it cannot: the path is what the person can change.
        return false;
    }
}

/** Whether `out` is written as a folder: it ends in a separator, and resolving it would drop it. */
function namesFolder(out: string): boolean {
    return out.endsWith('/') || out.endsWith(sep);
}

/**
 * Where each file of an export goes when `out` names a place on disk: under it, when it is a
 * folder that is there, is written as one, or there are several files; else it is the file itself.
 */
export async function targetsOf(files: readonly ExportFile[], out: string): Promise<ExportFile[]> {
    const root = resolve(out);

    if (files.length > 1 || namesFolder(out) || (await isFolder(root))) {
        return files.map(({ path, text }) => ({ path: join(root, path), text }));
    }

    return files.map(({ text }) => ({ path: root, text }));
}

/**
 * Writes a file, the folders above it made first, redacted at the write: the last hand before a
 * file others read, though every document was redacted before it was encoded. A place that cannot
 * take it is the command written wrong.
 */
async function written(path: string, text: string): Promise<void> {
    try {
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, redactedText(text), 'utf8');
    } catch {
        // The system's reason is a code the person cannot act on: the path is what they can change.
        throw new UsageError(`export cannot write "${path}".`);
    }
}

/**
 * Puts the files of an export where `out` says: stdout when it is not written, or `-`, and one
 * file only; else the file, or the folder that takes them all. Each path written is told on `err`,
 * so that stdout holds the document and nothing else.
 */
export async function writeExport(
    io: CliIo,
    files: readonly ExportFile[],
    format: string,
    out: string | null,
): Promise<void> {
    if (out === null || out === STDOUT) {
        const [only, ...more] = files;

        if (only === undefined || more.length > 0) {
            throw new UsageError(
                `${format} writes ${String(files.length)} files: name a folder with --out.`,
            );
        }

        io.out.write(only.text);

        return;
    }

    for (const file of await targetsOf(files, out)) {
        await written(file.path, file.text);
        io.err.write(`Wrote ${file.path}\n`);
    }
}
