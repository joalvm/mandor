import type { CliIo } from '../cli/cli-io.js';
import { EXIT_CODE } from '../cli/exit-code.js';
import { readGivenFile } from '../cli/read-given-path.js';
import { VALIDATE_USAGE } from '../cli/usage.js';
import { UsageError } from '../cli/usage-error.js';
import { validateOptions } from './validate-options.js';
import { validateText } from './validate-text.js';
import { workspaceFileReport } from './workspace-file-report.js';

/**
 * `mandor validate`: whether a workspace file meets the format, as the apps read it. It reads
 * the one file it is given and nothing else: it opens no origin, no secret and no network, and
 * writes nothing. Exits 1 when the file has an error; a warning is said and is no failure.
 */
export async function validateCommand(io: CliIo, args: readonly string[]): Promise<number> {
    const options = validateOptions(args);

    if (options.help) {
        io.out.write(VALIDATE_USAGE);

        return EXIT_CODE.passed;
    }

    const [written, ...others] = options.paths;

    if (written === undefined || others.length > 0) {
        throw new UsageError('validate takes one file: the workspace file to check.');
    }

    const file = await readGivenFile('validate', written, io.signal);

    io.signal.throwIfAborted();

    const report = workspaceFileReport(file.text, options.strict);

    io.out.write(
        options.json
            ? `${JSON.stringify(report, null, 2)}\n`
            : validateText(written, report, io.out),
    );

    return report.valid ? EXIT_CODE.passed : EXIT_CODE.failed;
}
