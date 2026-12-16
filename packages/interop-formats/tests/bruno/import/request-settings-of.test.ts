import { describe, expect, it } from 'vitest';

import { requestSettingsOf } from '../../../src/bruno/import/request-settings-of.js';

describe('the settings of a request of Bruno', () => {
    it('takes what it decides under the names Mandor gives it', () => {
        expect(
            requestSettingsOf({
                timeout: 5,
                followRedirects: false,
                maxRedirects: 2,
                forwardAuthorizationHeader: true,
            }),
        ).toEqual({
            timeoutMs: 5,
            followRedirects: false,
            maxRedirects: 2,
            followAuthorizationOnRedirect: true,
        });
    });

    it('leaves to the defaults a value Mandor would refuse', () => {
        expect(requestSettingsOf({ timeout: -1 })).toEqual({});
    });

    it.each([true, false])('takes whether it encodes the url: %s', (encodeUrl) => {
        expect(requestSettingsOf({ encodeUrl })).toEqual({ encodeUrl });
    });
});
