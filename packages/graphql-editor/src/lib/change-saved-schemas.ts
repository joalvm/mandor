import type { ErrorCode, Result } from '@mandor/ipc';
import { fireAndForget } from '@mandor/shell';

import { bumpSavedSchemas } from './saved-schemas-revision.js';

/**
 * Runs a change to the schemas of a workspace: once it lands, every request that reads one reads
 * it again; a failure is told in the words of its code and changes nothing else.
 */
export function changeSavedSchemas<T>(
    pending: Promise<Result<T>>,
    fail: (code: ErrorCode) => void,
    then?: (value: T) => void,
): void {
    fireAndForget(
        pending.then((result) => {
            if (!result.ok) {
                fail(result.error.code);

                return;
            }

            bumpSavedSchemas();
            then?.(result.value);
        }),
    );
}
