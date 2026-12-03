import type { CookiePort } from '@mandor/transport-sync';

/** Which jar: the one of an environment of a workspace, or of the workspace without one. */
export type JarPlace = {
    root: string;
    workspaceId: string;
    environmentId: string | null;
};

/** One send's view of its jar: the port the transport calls, and the end that keeps what changed. */
export type CookieSession = {
    port: CookiePort;
    finish: () => Promise<void>;
};

/** The jars a send carries cookies from and keeps them in: on disk in the app, in memory in a run. */
export type CookieJars = {
    session: (place: JarPlace) => Promise<CookieSession>;
};
