import { UsageError } from '../cli/usage-error.js';
import { type Address, idAddress, nameAddress } from './address.js';

/** What a command was handed to say where it works: an address, or an id. */
export type WrittenAddress = { address: string | null; id: string | null };

/**
 * The address a command was pointed at, written one way and no more: by the names the app
 * shows, or with `--id`. `verb` is what the command does there, as its errors say it.
 */
export function askedAddress({ address, id }: WrittenAddress, verb: string): Address {
    if (address !== null && id !== null) {
        throw new UsageError(`Name what to ${verb} once: an address or --id, not both.`);
    }

    if (id !== null) {
        return idAddress(id);
    }

    if (address === null) {
        throw new UsageError(`Name what to ${verb}: an address, or --id.`);
    }

    return nameAddress(address);
}
