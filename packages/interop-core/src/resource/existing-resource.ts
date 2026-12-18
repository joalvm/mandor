import type { ItemOrigin } from '@mandor/schema';

import type { ResourcePlace } from './resource-place.js';

/** What the workspace holds today, as a plan needs to see it: where it is, what it is called, who wrote it. */
export type ExistingResource = {
    place: ResourcePlace;
    /**
     * The connection id, or the collection path without extension. Identity inside the workspace, and
     * the only thing a plan compares: two resources are the same one when this matches.
     */
    route: string;
    name: string;
    /** Absent means a person wrote it, and that is exactly what turns an import into a conflict. */
    origin?: ItemOrigin | undefined;
    /**
     * The fingerprint of what the item reads now, next to the fingerprint the import stored when
     * it wrote it. The two disagreeing is what says a person edited the item after the import,
     * and it is why an update can start out of the import instead of over somebody's work. The
     * same reading against what the import would write now is what says an update changes
     * nothing. A folder keeps no claim to drift from: its fingerprint hashes the name and the
     * settings its file holds, for that second reading alone.
     */
    fingerprint?: string | undefined;
    /**
     * The kind an item is stored as. The fingerprint leaves it out, and writing an item writes its
     * kind, so an update tells nothing is left to write only when the kind is the same too.
     */
    itemKind?: string | undefined;
    /**
     * What the file of a connection holds of everything an import writes there, as one hash. The
     * fingerprint reads the four parts a mapper names; the file keeps more (query, notes, auth,
     * settings, scripts, the environment), and an update over it writes all of them. Absent
     * where the workspace cannot tell: no update of it is told to change nothing.
     */
    written?: string | undefined;
};
