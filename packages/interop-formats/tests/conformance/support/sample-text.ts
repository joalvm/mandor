import type { WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';

import { mandorFormatFor } from '../../../src/index.js';

/**
 * A workspace written the way the format of Mandor leaves an app: the one document an import
 * takes. The e2e of each app seeds a run with it, so what it reads is what the format wrote and
 * not a hand-made file.
 */
export async function mandorTextOf(app: WorkspaceKind, data: WorkspaceData): Promise<string> {
    const codec = await mandorFormatFor(app).load();
    const [file, ...others] = codec.documentsOf(data);

    if (file === undefined || others.length > 0) {
        throw new Error('the format of Mandor writes one document for a workspace');
    }

    return codec.textOf(file.document);
}
