import { createHash } from 'node:crypto';

/**
 * Hex characters kept of the digest. The hash tells whether a file changed since it was read and
 * proves nothing else: 64 bits leave an accidental match out of reach, and an agent passes the
 * value back with every edit, so a full digest would only cost it more to carry.
 */
const KEPT = 16;

/** What a file said when it was read, as a short value an edit hands back to prove it saw it. */
export function contentHashOf(text: string): string {
    return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, KEPT);
}
