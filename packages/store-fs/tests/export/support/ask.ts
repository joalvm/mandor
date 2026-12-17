import type { WorkspaceDataAsk } from '../../../src/export/workspace-data-of.js';

/** The plainest question: the whole workspace, schemas up to a megabyte. */
export const WHOLE: WorkspaceDataAsk = { schemaBytes: 1_048_576 };
