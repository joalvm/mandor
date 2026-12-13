import { APP_LABELS, APP_OF_KIND, type AppName } from '../repos/app-names.js';
import type { FoundWorkspace } from '../repos/repo-workspaces.js';

/** What the collections of each app hold, told when a tool of the other app is called on one. */
const HOLDS: Record<AppName, string> = {
    request: 'requests',
    realtime: 'messages and GraphQL operations, and connections beside them',
};

/** Refuses a workspace of the other app: a request has no place among messages, nor the reverse. */
export function assertApp(found: FoundWorkspace, app: AppName): void {
    const actual = APP_OF_KIND[found.workspace.kind];

    if (actual !== app) {
        throw new Error(
            `"${found.workspace.name}" is a workspace of Mandor ${APP_LABELS[actual]}: it holds ${HOLDS[actual]}.`,
        );
    }
}
