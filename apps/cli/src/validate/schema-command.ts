import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { WORKSPACE_CONTRACT_REVISION, workspaceJsonSchemaText } from '@mandor/schema';

import type { CliIo } from '../cli/cli-io.js';
import { EXIT_CODE } from '../cli/exit-code.js';
import { SCHEMA_USAGE } from '../cli/usage.js';
import { UsageError } from '../cli/usage-error.js';
import { usageOf } from '../cli/usage-of.js';

const OPTIONS = {
    out: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
} as const;

/** Writes the schema into a file, its folder made first; a place that cannot take it is a command written wrong. */
async function writtenTo(path: string, text: string): Promise<void> {
    try {
        await mkdir(dirname(resolve(path)), { recursive: true });
        await writeFile(resolve(path), text, 'utf8');
    } catch {
        // The system's reason is a code the person cannot act on: the path is what they can change.
        throw new UsageError(`schema cannot write "${path}".`);
    }
}

/**
 * `mandor schema`: the JSON Schema of the workspace file this build writes, as the format
 * publishes it, for an editor to check the file as it is typed. To stdout, or into `--out`.
 */
export async function schemaCommand(io: CliIo, args: readonly string[]): Promise<number> {
    const { values } = usageOf(() =>
        parseArgs({ args: [...args], options: OPTIONS, allowPositionals: false, strict: true }),
    );

    if (values.help === true) {
        io.out.write(SCHEMA_USAGE);

        return EXIT_CODE.passed;
    }

    io.signal.throwIfAborted();

    if (values.out === undefined) {
        io.out.write(workspaceJsonSchemaText());

        return EXIT_CODE.passed;
    }

    await writtenTo(values.out, workspaceJsonSchemaText());
    io.out.write(
        `Wrote the schema of the workspace file, contract ${WORKSPACE_CONTRACT_REVISION}, to ${values.out}.\n`,
    );

    return EXIT_CODE.passed;
}
