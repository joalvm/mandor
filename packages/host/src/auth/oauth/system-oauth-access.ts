import type { OAuthAccess } from '@mandor/runner';

import { requestCodePkce } from './code-pkce.js';
import { openInSystemBrowser } from './open-in-system-browser.js';
import { readToken, writeToken } from './token-cache.js';

/**
 * How both apps obtain an OAuth2 token: kept ciphered with the keychain of the system, or in
 * memory where there is none, and signed in at the browser of the system when the flow asks a
 * person.
 */
export const systemOAuthAccess: OAuthAccess = {
    store: {
        read: async (root, key) => (await readToken(root, key))?.token ?? null,
        write: async (root, key, token) => {
            await writeToken(root, key, token);
        },
    },
    signIn: (auth, options) =>
        requestCodePkce(auth, { openExternal: openInSystemBrowser, ...options }),
};
