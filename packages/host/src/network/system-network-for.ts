import { session } from 'electron';

import { networkFor, type NetworkFor } from '@mandor/runner';

import { readSecret } from '../origin/secret-store.js';
import { passphraseKey, PROXY_PASSWORD_KEY, readNetworkSettings } from './network-store.js';

/**
 * The network of this machine as both apps dial it: the settings kept beside the app, the proxy
 * the session of Electron resolves (the settings and the PAC of the system), the environment of
 * the process, and the secrets of the keychain.
 */
export function systemNetworkFor(userDataDir: string): NetworkFor {
    return networkFor({
        settings: () => readNetworkSettings(userDataDir),
        resolveProxy: (url) => session.defaultSession.resolveProxy(url),
        env: process.env,
        proxyPassword: () => keptSecret(userDataDir, PROXY_PASSWORD_KEY),
        passphrase: (certificateId) => keptSecret(userDataDir, passphraseKey(certificateId)),
    });
}

/** A machine without a keychain kept no secret: nothing to unseal, so the dial asks none. */
function keptSecret(userDataDir: string, key: string): Promise<string | null> {
    return readSecret(userDataDir, key).catch(() => null);
}
