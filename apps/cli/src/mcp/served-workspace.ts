import { APP_LABELS, APP_OF_KIND } from '../repos/app-names.js';
import type { FoundWorkspace } from '../repos/repo-workspaces.js';
import { type McpContext, servedWorkspaces } from './mcp-context.js';

function described({ workspace, repo }: FoundWorkspace): string {
    return `${workspace.id} (${workspace.name}, ${APP_LABELS[APP_OF_KIND[workspace.kind]]}, origin ${repo.origin})`;
}

/**
 * The workspace a tool works in, by the name the app shows or by its id. A write never guesses
 * between two: each is told with the id that names it alone.
 */
export function servedWorkspace(found: readonly FoundWorkspace[], written: string): FoundWorkspace {
    const named = found.filter(
        ({ workspace }) => workspace.name === written || workspace.id === written,
    );
    const [only] = named;

    if (only === undefined) {
        throw new Error(
            `No workspace is named "${written}". list_workspaces tells the ones there are.`,
        );
    }

    if (named.length > 1) {
        throw new Error(
            `"${written}" names ${String(named.length)} workspaces. Pass the id of one: ${named.map(described).join('; ')}.`,
        );
    }

    return only;
}

/** The workspace a tool names, among those the server serves now. */
export async function findWorkspace(context: McpContext, written: string): Promise<FoundWorkspace> {
    return servedWorkspace(await servedWorkspaces(context), written);
}
