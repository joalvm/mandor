import type { WorkspaceKind } from '@mandor/schema';

/** The apps the CLI reads, by the names the person knows them by. */
export type AppName = 'request' | 'realtime';

/** The app a workspace belongs to, by its kind. */
export const APP_OF_KIND: Record<WorkspaceKind, AppName> = { sync: 'request', async: 'realtime' };

/** What each app is called where the CLI prints it. */
export const APP_LABELS: Record<AppName, string> = { request: 'Request', realtime: 'Realtime' };
