import type { ExistingResource } from '../resource/existing-resource.js';
import type { ImportResource } from '../resource/import-resource.js';
import { fingerprintOf } from './fingerprint-of.js';

/**
 * Moves each GraphQL schema of an import off an id a stranger holds. A schema keeps the id it
 * arrives with while that id is free or holds what the same source wrote; when a person's schema,
 * or another source's, sits on it, the schema takes an id drawn from its source and its own id
 * instead of raising a conflict. The id is drawn, not random, so the next import of the same
 * document finds it again and updates it in place.
 */
export function placeGraphqlSchemas(
    resources: readonly ImportResource[],
    existing: readonly ExistingResource[],
): readonly ImportResource[] {
    const schemas = existing.filter((each) => each.place === 'graphql-schema');

    return resources.map((resource) => placed(resource, schemas));
}

function placed(resource: ImportResource, schemas: readonly ExistingResource[]): ImportResource {
    if (resource.place !== 'graphql-schema') {
        return resource;
    }

    return { ...resource, route: routeFor(resource, schemas) };
}

function routeFor(schema: ImportResource, existing: readonly ExistingResource[]): string {
    const drawn = fingerprintOf({ source: schema.origin.sourceId, id: schema.route });
    const atDrawn = existing.find((each) => each.route === drawn);
    const atOwn = existing.find((each) => each.route === schema.route);

    if (atDrawn !== undefined && sameSource(atDrawn, schema)) {
        return drawn;
    }

    return atOwn === undefined || sameSource(atOwn, schema) ? schema.route : drawn;
}

function sameSource(current: ExistingResource, schema: ImportResource): boolean {
    return (
        current.origin?.kind === schema.origin.kind &&
        current.origin.sourceId === schema.origin.sourceId
    );
}
