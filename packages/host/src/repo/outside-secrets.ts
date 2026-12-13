import { environmentSecretKey } from '@mandor/runner';
import type { ChangedEntity, Variable } from '@mandor/schema';
import {
    entityOfPath,
    keepSecrets,
    readEnvironment,
    readGlobals,
    writeEnvironment,
    writeGlobals,
} from '@mandor/store-fs';
import { globalsSecretKey } from '@mandor/vars';

import { keepSecretsAt } from '../secret/keep-environment-secrets.js';

/** Where the values of the secrets of an origin go: the store of this machine, under the origin. */
export type SecretsHome = { userDataDir: string; repo: string };

/** A file whose secrets travel without their values, as read, and how to take them out of it. */
type Spot = {
    variables: readonly Variable[];
    /** Keeps every secret value in the store first, and only then rewrites the file without them. */
    takeOut: () => Promise<void>;
};

type SpotOf = (root: string, entity: ChangedEntity, home: SecretsHome) => Promise<Spot | null>;

function holdsSecretValue(variables: readonly Variable[]): boolean {
    return variables.some((variable) => variable.secret && variable.value !== '');
}

async function environmentSpot(
    root: string,
    entity: ChangedEntity,
    home: SecretsHome,
): Promise<Spot | null> {
    if (entity.area !== 'environment') {
        return null;
    }

    const { workspaceId, id: environmentId } = entity;
    const environment = await readEnvironment(root, workspaceId, environmentId);
    const keep = keepSecretsAt({
        userDataDir: home.userDataDir,
        root,
        keyOf: (name) =>
            environmentSecretKey({ repo: home.repo, workspaceId, environmentId }, name),
    });

    return {
        variables: environment.variables,
        takeOut: () => writeEnvironment(root, workspaceId, environment, keep),
    };
}

async function globalsSpot(root: string, _entity: ChangedEntity, home: SecretsHome): Promise<Spot> {
    const globals = await readGlobals(root);
    const keep = keepSecretsAt({
        userDataDir: home.userDataDir,
        root,
        keyOf: (name) => globalsSecretKey(home.repo, name),
    });

    return {
        variables: globals.variables,
        takeOut: async () => {
            await keepSecrets(keep, globals);
            await writeGlobals(root, globals);
        },
    };
}

/** The two files whose secrets travel without their values. */
const SPOTS: Partial<Record<ChangedEntity['area'], SpotOf>> = {
    environment: environmentSpot,
    globals: globalsSpot,
};

/**
 * Makes a file written outside the app fit to commit. A value someone typed into a secret of an
 * environment or of the globals goes to the store of the system, and the file is rewritten without
 * it, as a save of the window does: it is the one thing that never reaches the origin, whoever
 * wrote it. Answers whether the path may be committed. A file that does not read as what it claims
 * to be holds no secret this app could name, and goes as it is; a value the store could not take
 * keeps the file out of every commit, where it waits for the next edit.
 *
 * Runs in the turn of the repo, as the commit of the path does.
 */
export async function takeOutSecretValues(
    root: string,
    path: string,
    home: SecretsHome,
): Promise<boolean> {
    const entity = entityOfPath(path);
    const spotOf = entity === null ? undefined : SPOTS[entity.area];

    if (entity === null || spotOf === undefined) {
        return true;
    }

    const spot = await spotOf(root, entity, home).catch(() => null);

    if (spot === null || !holdsSecretValue(spot.variables)) {
        return true;
    }

    try {
        await spot.takeOut();

        return true;
    } catch {
        return false;
    }
}
