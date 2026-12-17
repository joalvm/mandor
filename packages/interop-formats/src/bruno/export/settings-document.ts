import { definedOnly, type FormatDocument } from '@mandor/interop-core';
import type { RequestSettingsOverrides } from '@mandor/schema';

/** The settings of a request that Bruno has too; a request that decides none writes no key. */
export function settingsDocumentOf(settings: RequestSettingsOverrides): FormatDocument {
    const kept = definedOnly({
        timeout: settings.timeoutMs,
        followRedirects: settings.followRedirects,
        maxRedirects: settings.maxRedirects,
        forwardAuthorizationHeader: settings.followAuthorizationOnRedirect,
        // Only off is said: Bruno's own encoding would encode again what the url already carries.
        encodeUrl: settings.encodeUrl === false ? false : undefined,
    });

    return Object.keys(kept).length === 0 ? {} : { settings: kept };
}
