import { fingerprintOf } from '../plan/fingerprint-of.js';
import { connectionWrittenOf } from './connection-written.js';

/**
 * One hash of everything an import writes of a connection, read the same way from the document and
 * from the file it was written to: the file of a connection hashed as the fields of a document is
 * what an update over it would leave. A part the document does not say is not in the hash, and
 * neither is what the file keeps and the import never writes: its id and its claim.
 *
 * The things a write leaves as they are drop out, so the same connection hashes the same in both:
 * an address no document gave, and an environment nobody pointed it at.
 */
export function connectionWrittenFingerprint(
    name: string,
    fields: Readonly<Record<string, unknown>>,
): string {
    const { url, environmentId, ...written } = connectionWrittenOf(name, fields);

    return fingerprintOf({
        ...written,
        url: url === '' ? undefined : url,
        environmentId: environmentId ?? undefined,
    });
}
