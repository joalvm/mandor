/**
 * The parts each app of the end-to-end runs is split into, and the name each part reports under.
 *
 * Each app is split by spec file (`e2e-parts.mjs` deals them by the seconds they take), and the
 * apps run one window at a time, so a suite split in two takes half as long on two machines
 * without two windows sharing a desktop. The
 * scope of a change lists the parts it runs (`changed-scope.mjs`) and the reuse of an earlier proof
 * reads them back by name (`reused-checks.mjs`): both ask here, so the two cannot disagree on what
 * a part is called.
 */

/** The apps that open a window. */
export const APPS = ['async', 'sync'];

/** How many machines each app is split across. The workflow names its jobs with the same number. */
export const SHARDS = 2;

/**
 * @param {readonly string[]} apps
 * @returns {{ app: string; shard: number }[]} every part of each app, numbered from one
 */
export function shardsOf(apps) {
    return apps.flatMap((app) =>
        Array.from({ length: SHARDS }, (_, index) => ({ app, shard: index + 1 })),
    );
}

/** What the parts of an app are called together on a system: the unit a proof is reused by. */
export function groupName(app, system) {
    return `e2e ${app} (${system}-latest)`;
}

/** What one part reports under in a run of the workflow. */
export function jobName(app, shard, system) {
    return `e2e ${app} ${String(shard)}/${String(SHARDS)} (${system}-latest)`;
}

/** What every part of an app reports under on a system. */
export function jobNames(app, system) {
    return shardsOf([app]).map((part) => jobName(app, part.shard, system));
}
