import {
    colonPathOf,
    describedRowsOf,
    listedRows,
    type FormatDocument,
} from '@mandor/interop-core';
import type { HttpSend } from '@mandor/schema';

import { urlWithQuery } from './url-with-query.js';

function paramsOf(request: HttpSend): FormatDocument[] {
    const path = describedRowsOf(request.pathParams).map((row) => ({ ...row, type: 'path' }));
    const query = describedRowsOf(request.query).map((row) => ({ ...row, type: 'query' }));

    return [...query, ...path];
}

/** What a request and an example's request write alike: where it goes and with which rows. */
export function requestPartOf(request: HttpSend): FormatDocument {
    return {
        method: request.method,
        url: urlWithQuery({
            url: colonPathOf(request.url),
            query: request.query,
            encodeUrl: request.settings.encodeUrl,
        }),
        ...listedRows('headers', describedRowsOf(request.headers)),
        ...listedRows('params', paramsOf(request)),
    };
}
