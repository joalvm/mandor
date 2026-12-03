import { ChangedOnDiskError } from './changed-on-disk-error.js';
import { contentHashOf } from './content-hash.js';
import { readTextOrNull } from './read-text.js';

/**
 * The text of a file, as long as it is still the one read before: the first half of an edit made
 * by a process the app does not share a turn with. A file gone counts as changed. What is left
 * between this read and the write that follows is the time of one write, not of a conversation.
 */
export async function unchangedText(path: string, expectedHash: string): Promise<string> {
    const text = await readTextOrNull(path);

    if (text === null || contentHashOf(text) !== expectedHash) {
        throw new ChangedOnDiskError(path);
    }

    return text;
}
