import { homedir } from 'node:os';

import type { AppAbout } from '@mandor/ipc';
import { sessionSecrets } from '@mandor/runner';
import { app, nativeImage, shell } from 'electron';

import type { Logger } from '../log/create-logger.js';
import { logTail } from '../log/log-tail.js';
import { keptSecretValues } from '../origin/secret-store.js';
import type { UpdateSchedule } from '../update/update-schedule.js';
import type { AboutHandlerDeps } from './about.handlers.js';
import { diagnosticsText } from './diagnostics-text.js';
import { licensesPath } from './licenses-path.js';

/** The width the About draws the mark at, twice over, so a dense screen shows it sharp. */
const ICON_WIDTH = 128;

/** How many lines of the end of the log a report carries: enough to see what led to a fault. */
const LOG_LINES = 200;

/** What a report says of the channel of updates while the window has not handed its choice over. */
const CHANNEL_NOT_CHOSEN = 'not chosen yet';

/**
 * What a report of a fault is made of besides who the app is: the log, and what only the window
 * has told main. The file never crosses to the window, which asks for the text and nothing more.
 */
type DiagnosticsSources = {
    /** The language of the interface, as the window last said it. */
    holder: { language: () => string };
    /** The file the log is written to. */
    logFile: string;
    /** Settles once everything logged so far is on disk: the last line is the one asked about. */
    logger: Pick<Logger, 'flush'>;
    /** The channel of updates the person chose, or nothing while the window has not said. */
    schedule: Pick<UpdateSchedule, 'chosen'>;
    /**
     * Where the machine keeps its secrets: one marked after its line was written, or in a run
     * before this one, is in no secret of this session and still has to leave the report.
     */
    userDataDir: string;
};

/** The mark of the app as the window can draw it, or nothing when the install carries none. */
function iconOf(path: string | undefined): string {
    if (path === undefined) {
        return '';
    }

    const image = nativeImage.createFromPath(path);

    return image.isEmpty() ? '' : image.resize({ quality: 'best', width: ICON_WIDTH }).toDataURL();
}

function aboutOf(productName: string, iconPath: string | undefined): AppAbout {
    return {
        arch: process.arch,
        chrome: process.versions.chrome,
        electron: process.versions.electron,
        icon: iconOf(iconPath),
        name: productName,
        node: process.versions.node,
        platform: process.platform,
        system: process.getSystemVersion(),
        version: app.getVersion(),
    };
}

/**
 * The text of a report of a fault, as it is at the moment it is asked: the secrets of the session
 * and the ones the machine keeps are read after the log, so one marked while the log was read is
 * hidden as well.
 */
async function diagnosticsOf(about: AppAbout, sources: DiagnosticsSources): Promise<string> {
    await sources.logger.flush();

    const lines = await logTail(sources.logFile, LOG_LINES);

    return diagnosticsText({
        about,
        channel: sources.schedule.chosen()?.channel ?? CHANNEL_NOT_CHOSEN,
        home: homedir(),
        language: sources.holder.language(),
        lines,
        secrets: [...sessionSecrets(), ...(await keptSecretValues(sources.userDataDir))],
    });
}

/**
 * `registerAboutHandlers` over the real app: its version, its mark, its runtimes, the system it
 * runs on, the report of a fault it can put together and the file manager of that system.
 */
export function electronAboutDeps(
    productName: string,
    iconPath: string | undefined,
    sources: DiagnosticsSources,
): AboutHandlerDeps {
    return {
        about: () => aboutOf(productName, iconPath),
        diagnostics: () => diagnosticsOf(aboutOf(productName, undefined), sources),
        showLicenses: () =>
            shell.openPath(
                licensesPath({
                    appPath: app.getAppPath(),
                    packaged: app.isPackaged,
                    resourcesPath: process.resourcesPath,
                }),
            ),
    };
}
