import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { ImportResource, InteropDocument } from '@mandor/interop-core';

/**
 * What a fixture keeps: the model a document of the app reads to, what that model asks the
 * workspace to hold, and — for a round trip — what the workspace holds once it is written.
 */
export type Fixture = {
    document: InteropDocument;
    resources: ImportResource[];
    held?: InteropDocument;
};

export type FixtureName = 'ida-vuelta-2' | 'ida-vuelta-3' | 'ida-vuelta-openapi';

export function readFixture(name: FixtureName): Fixture {
    const text = readFileSync(
        fileURLToPath(new URL(`../fixtures/${name}.json`, import.meta.url)),
        'utf8',
    );

    return JSON.parse(text) as Fixture;
}
