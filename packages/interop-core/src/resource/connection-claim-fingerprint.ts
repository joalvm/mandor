import { fingerprintOf } from '../plan/fingerprint-of.js';

/** The four parts of a connection its claim hashes, whoever wrote it. */
export type ConnectionClaimParts = {
    name: string;
    url: string;
    transport: string;
    headers: readonly unknown[];
};

/**
 * The fingerprint an import claims a connection with: its name, address, transport and headers,
 * and nothing more. Every mapper that makes a connection and the workspace that reads one back
 * hash it here, because a part one side hashes and the other does not reads as an edit forever,
 * and the update the document brings is left unselected as if a person had made it.
 */
export function connectionClaimFingerprint(parts: ConnectionClaimParts): string {
    return fingerprintOf({
        name: parts.name,
        url: parts.url,
        transport: parts.transport,
        headers: parts.headers,
    });
}
