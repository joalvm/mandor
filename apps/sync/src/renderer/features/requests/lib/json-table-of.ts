import { REQUEST_ITEM_KIND, type RequestLine, type SendableItem } from '@mandor/schema';

import type { RequestSection } from './request-section.js';

/** The name of the table of the params: the key its view and its text are kept under. */
export const PARAMS_TABLE = 'params';

/** The name of the table of the fields of an urlencoded body. */
export const URLENCODED_TABLE = 'urlencoded';

/** The pairs of a section that can be read as JSON, with the name their table is kept under. */
export type JsonTable = { lines: readonly RequestLine[]; table: string };

/** The fields of the body, when the body is a table of pairs: the other kinds have no pairs to read. */
function urlencodedTableOf(request: SendableItem): JsonTable | undefined {
    if (request.kind !== REQUEST_ITEM_KIND || request.body.type !== 'urlencoded') {
        return undefined;
    }

    return { lines: request.body.fields, table: URLENCODED_TABLE };
}

function paramsTableOf(request: SendableItem): JsonTable {
    return { lines: request.query, table: PARAMS_TABLE };
}

/** What each section may hold as a table with a JSON view. The headers and the path have none. */
const TABLES: Partial<Record<RequestSection, (request: SendableItem) => JsonTable | undefined>> = {
    body: urlencodedTableOf,
    params: paramsTableOf,
};

/**
 * The table of pairs a section of the request holds, which is the one whose JSON text can be left
 * half written: the strip asks it to mark the tab. A section that holds no such table says none.
 */
export function jsonTableOf(request: SendableItem, section: RequestSection): JsonTable | undefined {
    return TABLES[section]?.(request);
}
