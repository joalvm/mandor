import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { UsageError } from '../cli/usage-error.js';

/** What every PEM certificate starts with: a file without it is no authority TLS can read. */
const PEM = '-----BEGIN CERTIFICATE-----';

async function caFile(written: string): Promise<string> {
    const path = resolve(written);
    const text = await readFile(path, 'utf8').catch(() => null);

    if (text === null) {
        throw new UsageError(`--cacert cannot read "${written}".`);
    }

    if (!text.includes(PEM)) {
        throw new UsageError(`--cacert takes PEM files, and "${written}" holds no certificate.`);
    }

    return path;
}

/**
 * The authority files of `--cacert`, each one read before the run: a file that cannot serve is
 * the command written wrong once, not every request failing with it.
 */
export function caFiles(written: readonly string[]): Promise<string[]> {
    return Promise.all(written.map(caFile));
}
