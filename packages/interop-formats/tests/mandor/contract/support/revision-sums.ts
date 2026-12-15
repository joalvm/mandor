import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** The file of a revision that lists the sum of every other file of it. */
export const SUMS_FILE = 'SHA256SUMS';

/** The files of a revision, as paths from its folder with `/`, in the order of their bytes. */
function filesOf(folder: string): string[] {
    return readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .filter((path) => path !== SUMS_FILE)
        .toSorted();
}

function lineOf(folder: string, path: string): string {
    const sum = createHash('sha256')
        .update(readFileSync(join(folder, path)))
        .digest('hex');

    return `${sum}  ${path}\n`;
}

/**
 * What `sha256sum` writes for every file of a revision but the list itself: a line per file with
 * its sum and its path, two spaces between. `sha256sum --check SHA256SUMS` in the folder of the
 * revision reads it back, here or at the address it is published at.
 */
export function revisionSums(folder: string): string {
    return filesOf(folder)
        .map((path) => lineOf(folder, path))
        .join('');
}
