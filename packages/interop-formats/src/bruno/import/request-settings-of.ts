import {
    requestSettingsSchema,
    type RequestSettings,
    type RequestSettingsOverrides,
} from '@mandor/schema';

import type { BrunoSettings } from '../document/bruno-tree.js';

/** A value Mandor would refuse (a timeout of 0, say) leaves the setting to the defaults. */
function accepted(key: keyof RequestSettings, value: unknown): boolean {
    return value !== undefined && requestSettingsSchema.safeParse({ [key]: value }).success;
}

/** What a request of Bruno decides, under the names Mandor gives it. */
export function requestSettingsOf(settings: BrunoSettings): RequestSettingsOverrides {
    const named: [keyof RequestSettings, unknown][] = [
        ['timeoutMs', settings.timeout],
        ['followRedirects', settings.followRedirects],
        ['maxRedirects', settings.maxRedirects],
        ['followAuthorizationOnRedirect', settings.forwardAuthorizationHeader],
        ['encodeUrl', settings.encodeUrl],
    ];

    return Object.fromEntries(named.filter(([key, value]) => accepted(key, value)));
}
