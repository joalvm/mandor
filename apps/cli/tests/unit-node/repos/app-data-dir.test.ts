import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { appDataDir } from '../../../src/repos/app-data-dir.js';

const HOME = join('home', 'ada');

describe('the folder where the apps keep their data', () => {
    it.each([
        ['win32', { APPDATA: 'roaming' }, 'roaming'],
        ['win32', {}, join(HOME, 'AppData', 'Roaming')],
        ['win32', { APPDATA: '' }, join(HOME, 'AppData', 'Roaming')],
        ['darwin', { XDG_CONFIG_HOME: 'ignored' }, join(HOME, 'Library', 'Application Support')],
        ['linux', { XDG_CONFIG_HOME: join('xdg', 'config') }, join('xdg', 'config')],
        ['linux', {}, join(HOME, '.config')],
        ['freebsd', {}, join(HOME, '.config')],
    ] as const)('is found on %s from %o as Electron finds it', (platform, env, expected) => {
        expect(appDataDir({ platform, env, home: HOME })).toBe(expected);
    });
});
