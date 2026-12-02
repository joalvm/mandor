import { describe, expect, it } from 'vitest';

import type { JarPlace } from '../../src/cookies/cookie-jars.js';
import { memoryCookieJars } from '../../src/cookies/memory-cookie-jars.js';

const STAGING: JarPlace = { root: '/origin', workspaceId: 'payments', environmentId: 'staging' };

describe('the jars of one run', () => {
    it('hands the cookie an answer set to the next send of the same environment', async () => {
        const jars = memoryCookieJars();
        const login = await jars.session(STAGING);

        await login.port.store('https://a.test/login', ['sid=abc; Path=/']);
        await login.finish();

        const next = await jars.session(STAGING);

        await expect(next.port.header('https://a.test/me')).resolves.toBe('sid=abc');
    });

    it.each([
        { environmentId: 'prod' },
        { environmentId: null },
        { workspaceId: 'billing' },
        { root: '/other' },
    ])('keeps apart the jar of another place: %o', async (other) => {
        const jars = memoryCookieJars();
        const login = await jars.session(STAGING);

        await login.port.store('https://a.test/login', ['sid=abc; Path=/']);

        const elsewhere = await jars.session({ ...STAGING, ...other });

        await expect(elsewhere.port.header('https://a.test/me')).resolves.toBeNull();
    });

    it('starts every run with empty jars', async () => {
        const login = await memoryCookieJars().session(STAGING);

        await login.port.store('https://a.test/login', ['sid=abc; Path=/']);

        const fresh = await memoryCookieJars().session(STAGING);

        await expect(fresh.port.header('https://a.test/me')).resolves.toBeNull();
    });
});
