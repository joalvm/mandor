import { currentItemOf } from '@mandor/schema';

import type { ImportResource } from '../resource/import-resource.js';
import { fingerprintOf } from './fingerprint-of.js';

/**
 * The item a resource writes, in the form it is read in. A format that keeps GraphQL as a body
 * brings a request with one: by POST it enters as the GraphQL request it is, by any other method
 * as a request with the JSON it sends. What changed is hashed again, the name and the fields, as
 * the mappers hash an item, so the next import finds what this one wrote untouched. Every other
 * resource stays as its mapper made it.
 */
export function currentItemResource(resource: ImportResource): ImportResource {
    const current =
        resource.itemKind === null ? undefined : currentItemOf(resource.itemKind, resource.fields);

    if (current === undefined || !current.converted) {
        return resource;
    }

    return {
        ...resource,
        itemKind: current.kind,
        fields: current.fields,
        origin: {
            ...resource.origin,
            fingerprint: fingerprintOf({ name: resource.name, ...current.fields }),
        },
    };
}
