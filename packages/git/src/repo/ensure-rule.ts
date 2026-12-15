import { readFile, writeFile } from 'node:fs/promises';

/**
 * Adds the rule when it is absent, on its own line, and leaves everything else in place. A rule
 * is a whole line: a comment or another path that only mentions it would leave `.mandor/` out.
 */
export async function ensureRule(file: string, rule: string): Promise<void> {
    const current = await readFile(file, 'utf8').catch(emptyWhenMissing);
    const present = current.split(/\r?\n/).some((line) => line.trim() === rule);

    if (present) {
        return;
    }

    await writeFile(file, `${endedWithNewline(current)}${rule}\n`, 'utf8');
}

/**
 * No file is an empty one. A file that is there and cannot be read — locked for a moment, out
 * of reach — is a failure: read as empty, it would be written back with only the new rule.
 */
function emptyWhenMissing(error: unknown): string {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return '';
    }

    throw error;
}

function endedWithNewline(text: string): string {
    if (text === '' || text.endsWith('\n')) {
        return text;
    }

    return `${text}\n`;
}
