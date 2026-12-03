import { contentHashOf } from './content-hash.js';
import { FileReadError } from './file-read-error.js';
import { orRefusal } from './or-refusal.js';
import { parsedDocument } from './parsed-document.js';
import { readFileText } from './read-file-text.js';

/** A value read from a file, with the hash of the text it was parsed from. */
export type Hashed<T> = { value: T; hash: string };

async function textAt(path: string): Promise<string> {
    try {
        return await readFileText(path);
    } catch (error) {
        throw new FileReadError({ path, message: String(error) });
    }
}

/**
 * Reads a file once and answers what it says with the hash of that very text: a hash taken from a
 * second read could belong to a later text, and an edit that hands it back would pass over a
 * change it never saw. A file that cannot be read or parsed is a refusal.
 */
export async function readHashed<T>(
    path: string,
    parse: (input: unknown) => T,
): Promise<Hashed<T>> {
    const text = await textAt(path);
    const value = orRefusal(path, () => parse(parsedDocument(text).toJS()));

    return { value, hash: contentHashOf(text) };
}
