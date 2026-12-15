import { readFile } from 'node:fs/promises';

/**
 * The last lines of the log that say something, oldest first. The logger caps the file at two
 * mebibytes, so it is read whole: a window over the end of it would cut a line, and a multi-byte
 * character, in half.
 *
 * A log that is missing or cannot be read gives nothing instead of failing: a report is worth
 * sending without its log, and what went wrong with the file is no news to the person who asks.
 */
export async function logTail(file: string, lines: number): Promise<string[]> {
    if (lines < 1) {
        return [];
    }

    // Nothing to read is an empty tail, whatever the reason: see above.
    const text = await readFile(file, 'utf8').catch(() => '');
    const written = text
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line) => line !== '');

    return written.slice(Math.max(0, written.length - lines));
}
