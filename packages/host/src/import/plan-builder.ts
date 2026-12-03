import { FormatInputError, type InteropFormat } from '@mandor/interop-core';
import {
    failure,
    importPlanBuildRequestSchema,
    type Err,
    type ImportPlanBuildRequest,
    type ImportPlanBuilt,
    type Result,
} from '@mandor/ipc';
import { buildImportPlan, type HeldSecrets, type ImportKeeps } from '@mandor/store-fs';
import { z } from 'zod';

import { checkedRequest } from '../ipc/checked-request.js';
import { failureOf } from '../ipc/failure-of.js';
import { rootedHandler } from '../ipc/rooted-handler.js';
import { formatOfFiles } from './format-of-files.js';
import type { ReadImport } from './read-import.js';

type PlanSources = { read: ReadImport; held: HeldSecrets };

/**
 * The handler that builds the whole difference of an import without touching disk. The request
 * names no format: the files are shown to the ones the app lists, and the first that recognizes
 * them reads them, through `read`: in the app, in a worker of its own, so a document built to
 * hang its parser never stops main. The parser loads then, never at startup. What the document holds
 * that the app keeps no place for stays in the plan, unmarked and with its reason. The plan crosses
 * to the window, so the values of the secrets stay behind in `held`.
 */
export function planBuilder(
    formats: readonly InteropFormat[],
    keeps: ImportKeeps,
    read: ReadImport,
    held: HeldSecrets = new Map(),
): (raw: unknown) => Promise<Result<ImportPlanBuilt>> {
    return async (raw) => {
        const request = checkedRequest(importPlanBuildRequestSchema, raw);

        if (!request.ok) {
            return request;
        }

        const format = formatOfFiles(formats, request.value.files);

        if (!format.ok) {
            return format;
        }

        return rootedHandler(
            z.unknown(),
            (root) => planOf(root, format.value, request.value, { ...keeps, read, held }),
            refusalOf,
        )(null);
    };
}

async function planOf(
    root: string,
    format: InteropFormat,
    { files, scope, workspaceId }: ImportPlanBuildRequest,
    { stores, folderSettings, read: readFiles, held }: ImportKeeps & PlanSources,
): Promise<ImportPlanBuilt> {
    const read = await readFiles(format, files, scope);

    return buildImportPlan(root, read, { scope, workspaceId, stores, folderSettings, held });
}

/**
 * A document the format refused to read is a bad request, and the log gets every problem it
 * found, not only the first. Each format names its refusal after `FormatInputError`, so one
 * class of the contract tells them all without the host naming a format.
 */
function refusalOf(error: unknown): Err {
    if (error instanceof FormatInputError) {
        return failure('bad-request', error.problems.join(' | '));
    }

    return failureOf(error);
}
