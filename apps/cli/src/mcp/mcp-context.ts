import type { CliIo } from '../cli/cli-io.js';
import { knownRepos } from '../repos/known-repos.js';
import { type FoundWorkspace, repoWorkspaces } from '../repos/repo-workspaces.js';
import type { McpAllow } from './mcp-options.js';

/** What the server was started with: where it reads, what it serves and what it may do. */
export type McpContext = {
    io: CliIo;
    /** The folders written with `--repo`; with none, the origins of the machine. */
    repos: readonly string[];
    /** The origin written with `--origin`; null serves every one. */
    origin: string | null;
    allow: McpAllow;
    /**
     * Aborted once the server stops serving, when the agent closes its end or at the first
     * Ctrl+C: a write that has not taken its turn by then never starts.
     */
    ended: AbortSignal;
};

/**
 * The workspaces of every repo the server serves, read again on each call: an origin the app
 * adds while the server runs is there for the next call, and so is whatever the app wrote. What a
 * repo could not read goes to the log of the server, never to the agent's channel.
 */
export async function servedWorkspaces(context: McpContext): Promise<FoundWorkspace[]> {
    const repos = await knownRepos({
        appData: context.io.appData,
        apps: ['request', 'realtime'],
        repos: context.repos,
        origin: context.origin,
    });

    return repoWorkspaces(repos, context.io.err);
}
