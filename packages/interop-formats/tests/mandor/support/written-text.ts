import type { WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';

import { mandorFormatFor } from '../../../src/index.js';

/** The text the format of an app writes for a workspace, as the file a person would open. */
export async function writtenText(app: WorkspaceKind, data: WorkspaceData): Promise<string> {
    const codec = await mandorFormatFor(app).load();
    const [file] = codec.documentsOf(data);

    if (file === undefined) {
        throw new Error('the format wrote no file');
    }

    return codec.textOf(file.document);
}
