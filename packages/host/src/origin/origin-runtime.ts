import type { NetworkAccess } from '@mandor/git';
import { CHANNELS } from '@mandor/ipc';
import type { ChangedEntity, OriginKind, OriginSyncState } from '@mandor/schema';
import { entityOfPath, type RepoWatcher, type StoredOrigin, watchRepo } from '@mandor/store-fs';

import { pushToWindow, type PushTarget } from '../ipc/push-to-window.js';
import type { Logger } from '../log/create-logger.js';
import { onConflictRecorded, onConflictsChanged } from '../repo/conflict-events.js';
import { forgetTexts } from '../repo/known-texts.js';
import { nameOnDisk } from '../repo/name-on-disk.js';
import { commitLeftovers, followOutsideChanges } from '../repo/outside-changes.js';
import { recoverOrigin } from '../repo/recover-origin.js';
import type { SecretsHome } from '../repo/outside-secrets.js';
import { stepDepsOf } from '../sync/step-deps.js';
import { startSyncLoop, type SyncLoop } from '../sync/sync-loop.js';
import { onSyncStateChanged, syncStateOf } from '../sync/sync-state.js';
import { syncStep } from '../sync/sync-step.js';

type Running = {
    root: string;
    watcher: RepoWatcher;
    loop: SyncLoop | null;
};

/**
 * The origin the runtime follows: where it lives, its id, which names its secrets, and the user
 * data of the app, where a value of a secret written into a file by hand is kept instead.
 */
export type RuntimeOrigin = Pick<StoredOrigin, 'root' | 'id'> & { userDataDir: string };

/** What the origin needs to be followed against its remote: what kind it is and how to reach it. */
export type OriginSync = {
    name: string;
    kind: OriginKind;
    access: () => Promise<NetworkAccess>;
};

let running: Running | null = null;

/** What the last origin opened asked of its repo, settled: it never rejects, and outlives a close. */
let opening: Promise<void> = Promise.resolve();
let window: PushTarget | null = null;

/**
 * Hands the runtime the window it speaks to. Until there is one, what the disk says is heard
 * and dropped; once there is, the window hears the files that changed under it and the clashes
 * that were kept. Answers how to take the window back.
 */
export function bindRuntimeWindow(target: PushTarget): () => void {
    window = target;

    const stopClashes = onConflictRecorded((root, path) => {
        const entity = entityOfPath(path);

        if (entity === null) {
            return;
        }

        // The name is read as the clash is announced: the window never gets a path to name it by.
        void nameOnDisk(root, path).then((name) => {
            if (window === target) {
                pushToWindow(target, CHANNELS.conflictRecorded, { entity, name });
            }
        });
    });

    const stopList = onConflictsChanged((root) => {
        if (running?.root === root && window === target) {
            pushToWindow(target, CHANNELS.conflictChanged, {});
        }
    });

    const stopState = onSyncStateChanged((root, state) => {
        if (running?.root === root && window === target) {
            pushToWindow(target, CHANNELS.originStateChanged, state);
        }
    });

    return () => {
        stopClashes();
        stopList();
        stopState();

        if (window === target) {
            window = null;
        }
    };
}

/**
 * Tells the window that entities changed on disk. The watcher stays quiet about what the app wrote
 * itself, as the window wrote it; a change main makes on its own, for a script, says it here.
 */
export function pushChanges(changes: ChangedEntity[]): void {
    if (window !== null) {
        pushToWindow(window, CHANNELS.repoChanged, { changes });
    }
}

/**
 * Starts what the open origin needs alive while the window works in it: the watcher of its
 * files and, when it is told how to reach its remote, the loop that keeps the two in step. The
 * origin before it, if any, is closed first, so there is never more than one.
 */
export function openOriginRuntime(origin: RuntimeOrigin, logger: Logger, sync?: OriginSync): void {
    closeOriginRuntime();

    const { root } = origin;
    const home: SecretsHome = { userDataDir: origin.userDataDir, repo: origin.id };

    // Taken first, so its turn comes before any other.
    opening = settleOpening(root, home, logger);

    const opened: Running = {
        root,
        watcher: watchRepo(root, (changes) => {
            // A batch that could not be followed leaves the window on what it had: worth a line
            // in the log, not a fault of the process.
            void followOutsideChanges(root, changes, pushChanges, home).catch((error: unknown) => {
                logger.log(
                    'warn',
                    `an edit made outside the app was not followed: ${String(error)}`,
                );
            });
        }),
        loop: null,
    };

    running = opened;

    // After `running` is set: the loop says its first state at once, and the window hears it.
    opened.loop =
        sync === undefined ? null : loopOf({ root, kind: sync.kind, name: sync.name }, sync);
}

/**
 * What opening asks of the repo before anything else: a crash can leave it half merged or locked,
 * a pulled change can take the private directory out of its ignore rule, and what a crash or a
 * closed app left out of every commit would keep the tree dirty for good. A failure is a line in
 * the log, never a fault of the origin.
 */
function settleOpening(root: string, home: SecretsHome, logger: Logger): Promise<void> {
    const recovered = recoverOrigin(root).catch((error: unknown) => {
        logger.log('warn', `the repo could not be put right at opening: ${String(error)}`);
    });

    return recovered
        .then(() => commitLeftovers(root, home))
        .catch((error: unknown) => {
            logger.log('warn', `what the tree held at opening was not committed: ${String(error)}`);
        });
}

/**
 * Once what the last origin started as it opened is done, closed or not. Whoever takes its
 * directory away waits for it first: git may still be running there.
 */
export function openingSettled(): Promise<void> {
    return opening;
}

function loopOf(origin: Pick<StoredOrigin, 'root' | 'kind' | 'name'>, sync: OriginSync): SyncLoop {
    const deps = stepDepsOf(origin, sync.access, pushChanges);

    return startSyncLoop(origin, () => syncStep(origin, deps));
}

/** Asks the loop of the open origin for a step: the window took the focus, or a clash was answered. */
export function requestSync(): void {
    running?.loop?.request();
}

/** Where the open origin stands against its remote, or nothing when no loop follows it. */
export function openSyncState(): OriginSyncState | null {
    return running === null ? null : syncStateOf(running.root);
}

/** Stops the watcher of the origin the window leaves and forgets what the window believed. */
export function closeOriginRuntime(): void {
    if (running === null) {
        return;
    }

    running.watcher.dispose();
    running.loop?.dispose();
    forgetTexts(running.root);
    running = null;
}
