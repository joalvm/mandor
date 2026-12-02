import { join } from 'node:path';

/** What the folder of the data of the apps is made of: the system, its variables and the home. */
export type AppDataPlace = {
    platform: NodeJS.Platform;
    env: Readonly<Record<string, string | undefined>>;
    home: string;
};

/** A variable of the environment, unless it is unset or empty: an empty one points nowhere. */
function setOr(value: string | undefined, fallback: string): string {
    return value === undefined || value === '' ? fallback : value;
}

function windows({ env, home }: AppDataPlace): string {
    return setOr(env['APPDATA'], join(home, 'AppData', 'Roaming'));
}

function mac({ home }: AppDataPlace): string {
    return join(home, 'Library', 'Application Support');
}

function linux({ env, home }: AppDataPlace): string {
    return setOr(env['XDG_CONFIG_HOME'], join(home, '.config'));
}

const BY_PLATFORM: Partial<Record<NodeJS.Platform, (place: AppDataPlace) => string>> = {
    win32: windows,
    darwin: mac,
};

/**
 * The folder Electron calls `appData`, worked out as Electron works it out but with no Electron:
 * each app keeps its data in a folder inside it named after its manifest. Every other system is
 * read the way Linux is.
 */
export function appDataDir(place: AppDataPlace): string {
    return (BY_PLATFORM[place.platform] ?? linux)(place);
}
