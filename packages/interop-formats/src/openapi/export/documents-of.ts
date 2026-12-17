import { workspaceToIr, type FormatFile, type WorkspaceData } from '@mandor/interop-core';
import { slugify } from '@mandor/schema';

import { irToDocument } from './interop-to-document.js';

/**
 * The workspace as the one OpenAPI document it describes (3.1, or 3.2 with QUERY), in a file
 * named after it.
 */
export function documentsOf(data: WorkspaceData): FormatFile[] {
    return [{ path: `${slugify(data.name)}.yaml`, document: irToDocument(workspaceToIr(data)) }];
}
