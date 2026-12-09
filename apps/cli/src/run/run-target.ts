import { type Address, idAddress, nameAddress } from '../address/address.js';
import { addressTargets } from '../address/address-targets.js';
import { oneTarget } from '../address/one-target.js';
import { UsageError } from '../cli/usage-error.js';
import type { FoundWorkspace } from '../repos/repo-workspaces.js';
import type { RunOptions } from './run-options.js';

/** What a run sends: a collection, a folder or a request of one workspace of Request. */
export type RunTarget = { found: FoundWorkspace; path: string };

function addressOf({ address, id }: Pick<RunOptions, 'address' | 'id'>): Address {
    if (address !== null && id !== null) {
        throw new UsageError('Name what to run once: an address or --id, not both.');
    }

    if (id !== null) {
        return idAddress(id);
    }

    if (address === null) {
        throw new UsageError('Name what to run: an address, or --id.');
    }

    return nameAddress(address);
}

/** The one place a run is pointed at, when it is something a run can send. */
export async function runTarget(
    found: readonly FoundWorkspace[],
    options: Pick<RunOptions, 'address' | 'id'>,
): Promise<RunTarget> {
    const address = addressOf(options);
    const target = oneTarget(await addressTargets(found, address), address.text);

    if (target.path === null) {
        throw new UsageError(
            `"${address.text}" is a workspace: name a collection, folder or request in it.`,
        );
    }

    if (target.found.workspace.kind !== 'sync') {
        throw new UsageError(
            `"${address.text}" is of Mandor Realtime: its messages go over a connection in the app, and mandor run sends none.`,
        );
    }

    return { found: target.found, path: target.path };
}
