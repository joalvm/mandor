import type { ImportPlan } from '@mandor/interop-core';
import {
    applyImportPlan,
    buildImportPlan,
    type HeldSecrets,
    repoRelative,
    workspaceDir,
} from '@mandor/store-fs';

import type { CliIo } from '../cli/cli-io.js';
import { EXIT_CODE } from '../cli/exit-code.js';
import { IMPORT_USAGE } from '../cli/usage.js';
import { APP_LABELS, APP_OF_KIND } from '../repos/app-names.js';
import { commitChange } from '../repos/commit-change.js';
import { knownRepos } from '../repos/known-repos.js';
import { repoWorkspaces } from '../repos/repo-workspaces.js';
import { APP_IMPORTS } from './app-imports.js';
import { IMPORT_SCOPE, importDocument } from './import-document.js';
import { importOptions, type ImportOptions } from './import-options.js';
import { importReport, type ImportReport } from './import-report.js';
import { importText } from './import-text.js';
import { importWorkspace } from './import-workspace.js';

/**
 * The plan as the window starts it: what a person edited since stays out, and so does every
 * removal. `--prune` ticks the removals: what the document wrote before and carries no longer.
 */
function chosen(plan: ImportPlan, prune: boolean): ImportPlan {
    if (!prune) {
        return plan;
    }

    return {
        ...plan,
        entries: plan.entries.map((entry) => ({
            ...entry,
            selected: entry.selected || entry.class === 'removal',
        })),
    };
}

/**
 * Finds the workspace, reads the document as its app would, writes the plan and saves it: what
 * `mandor import` prints and the tool of the MCP answers.
 */
export async function importReportOf(io: CliIo, options: ImportOptions): Promise<ImportReport> {
    const repos = await knownRepos({
        appData: io.appData,
        apps: ['request', 'realtime'],
        repos: options.repos,
        origin: options.origin,
    });
    const found = importWorkspace(await repoWorkspaces(repos, io.err), options.workspace);
    const { repo, workspace } = found;
    const app = APP_OF_KIND[workspace.kind];
    const keeps = APP_IMPORTS[app];
    const { format, read } = await importDocument(
        options.paths,
        keeps.formats,
        `Mandor ${APP_LABELS[app]}`,
    );
    const held: HeldSecrets = new Map();
    const built = await buildImportPlan(repo.root, read, {
        ...keeps,
        scope: IMPORT_SCOPE,
        workspaceId: workspace.id,
        held,
    });
    const plan = chosen(built.plan, options.prune);
    const applied = options.dryRun ? null : await applyImportPlan(repo.root, workspace.id, plan);
    const commit =
        applied === null
            ? { committed: false }
            : await commitChange(
                  repo,
                  [repoRelative(repo.root, workspaceDir(repo.root, workspace.id))],
                  {
                      kind: 'import-document',
                      name: built.name,
                  },
              );

    return importReport({
        found,
        document: built.name,
        format: format.label,
        plan,
        applied,
        held,
        commit,
    });
}

/**
 * `mandor import`: a document into a workspace that is there, the way the window imports a
 * collection, for a CI that keeps one up to date from its spec. Exits 1 when an entry let in
 * could not be written; what stayed out on purpose is told, and is no failure.
 */
export async function importCommand(io: CliIo, args: readonly string[]): Promise<number> {
    const options = importOptions(args);

    if (options.help) {
        io.out.write(IMPORT_USAGE);

        return EXIT_CODE.passed;
    }

    const report = await importReportOf(io, options);
    const failed = report.entries.some((entry) => entry.outcome === 'failed');

    io.out.write(
        options.json ? `${JSON.stringify(report, null, 2)}\n` : importText(report, io.out),
    );

    return failed ? EXIT_CODE.failed : EXIT_CODE.passed;
}
