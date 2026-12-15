import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { WORKSPACE_CONTRACT_REVISION } from '@mandor/schema';

/** The folder the contract of every revision is published from. */
const CONTRACT_FOLDER = fileURLToPath(new URL('../../../contract/workspace', import.meta.url));

/** The path of a file of the contract of the revision this build writes, as the repo keeps it. */
export function contractFile(...inside: string[]): string {
    return join(CONTRACT_FOLDER, WORKSPACE_CONTRACT_REVISION, ...inside);
}
