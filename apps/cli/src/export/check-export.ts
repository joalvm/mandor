import { readFile } from 'node:fs/promises';

import { redactedText } from '@mandor/runner';

import type { CliIo } from '../cli/cli-io.js';
import { EXIT_CODE } from '../cli/exit-code.js';
import type { ExportFile } from './export-files.js';
import { targetsOf } from './write-export.js';

/** Whether the file on disk holds the bytes a write of this text leaves, to the byte; a file that is not there holds none. */
async function holds({ path, text }: ExportFile): Promise<boolean> {
    try {
        return Buffer.from(redactedText(text), 'utf8').equals(await readFile(path));
    } catch {
        // A file nobody can read is a file that is not what the workspace exports now.
        return false;
    }
}

/**
 * Compares what the workspace exports now with what is written at `out`, byte by byte, and
 * writes nothing: each file that is missing or differs is named on stderr, and the exit code
 * says whether any did. A pipeline fails on it when the contract it publishes fell behind.
 */
export async function checkExport(
    io: CliIo,
    files: readonly ExportFile[],
    out: string,
): Promise<number> {
    const targets = await targetsOf(files, out);
    const same = await Promise.all(targets.map(holds));
    const behind = targets.filter((_target, index) => !same[index]);

    for (const { path } of behind) {
        io.err.write(`${path} is not what the workspace exports now\n`);
    }

    return behind.length === 0 ? EXIT_CODE.passed : EXIT_CODE.failed;
}
