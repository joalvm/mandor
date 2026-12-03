import { CookieJar } from 'tough-cookie';

import type { CookieJars, JarPlace } from './cookie-jars.js';
import { jarCookiePort } from './jar-cookie-port.js';

/** One jar per environment of a workspace of an origin: the same split the app keeps on disk. */
function keyOf(place: JarPlace): string {
    return JSON.stringify([place.root, place.workspaceId, place.environmentId]);
}

/**
 * The jars of one run, kept in memory: a cookie a login sets reaches the sends after it in the
 * same environment, and nothing is written when the run ends.
 */
export function memoryCookieJars(): CookieJars {
    const jars = new Map<string, CookieJar>();

    return {
        session: (place) => {
            const key = keyOf(place);
            const jar = jars.get(key) ?? new CookieJar();

            jars.set(key, jar);

            return Promise.resolve({ port: jarCookiePort(jar), finish: () => Promise.resolve() });
        },
    };
}
