import type { InteropFile } from '@mandor/interop-core';
import type { ConsoleWrite } from '@mandor/shell';

type ImportFailure = {
    /** The files the import was reading, when it had any: their names, never their folders. */
    files: readonly InteropFile[];
    /** Writes the line that names the files, in the language of the window. */
    filesLine: (names: string) => string;
    /** Where the console says the entry came from. */
    source: string;
    /** What the toast said. */
    title: string;
    /** What the host said went wrong, as it wrote it in its log. */
    why: string;
};

/** The name of a file without the folders it came from. */
function nameOf(path: string): string {
    return path.split(/[\\/]/u).at(-1) ?? path;
}

/**
 * An import that failed, as the console keeps it: the words of the toast, and under them the
 * files it was reading and the reason the host gave, so the person can tell which file and what
 * in it went wrong after the toast is gone.
 */
export function importFailureWrite({
    files,
    filesLine,
    source,
    title,
    why,
}: ImportFailure): ConsoleWrite {
    const names = files.map((file) => nameOf(file.path)).join(', ');
    const lines = [names === '' ? '' : filesLine(names), why].filter((line) => line !== '');

    return {
        level: 'error',
        text: title,
        detail: lines.length === 0 ? undefined : lines.join('\n'),
        source,
    };
}
