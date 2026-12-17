import { rememberSessionSecrets } from '@mandor/runner';
import { describe, expect, it } from 'vitest';

import { EXIT_CODE } from '../../../src/cli/exit-code.js';
import { runMandor } from '../../../src/cli/run-mandor.js';
import { EXPORT_USAGE } from '../../../src/export/export-usage.js';
import { MAIN_USAGE } from '../../../src/cli/usage.js';
import { testIo } from '../support/test-io.js';

describe('the commands of mandor', () => {
    it('prints its usage on stderr and exits 2 when no command is named', async () => {
        const { io, out, err } = testIo([]);

        await expect(runMandor(io)).resolves.toBe(EXIT_CODE.usage);
        expect(err.text()).toBe(MAIN_USAGE);
        expect(out.text()).toBe('');
    });

    it.each(['--help', '-h'])('prints its usage on stdout for %s', async (flag) => {
        const { io, out } = testIo([flag]);

        await expect(runMandor(io)).resolves.toBe(EXIT_CODE.passed);
        expect(out.text()).toBe(MAIN_USAGE);
    });

    it.each(['--version', '-v'])('prints its version for %s', async (flag) => {
        const { io, out } = testIo([flag]);

        await expect(runMandor(io)).resolves.toBe(EXIT_CODE.passed);
        expect(out.text()).toBe('1.2.3\n');
    });

    it('refuses a command it does not know and points at the list of them', async () => {
        const { io, err } = testIo(['launch']);

        await expect(runMandor(io)).resolves.toBe(EXIT_CODE.usage);
        expect(err.text()).toBe(
            'error: Unknown command "launch".\nRun "mandor --help" for the commands.\n',
        );
        expect(err.tones).toContainEqual(['red', 'error']);
    });

    it('points a command written wrong at the help of that command', async () => {
        const { io, err } = testIo(['run', '--colour']);

        await expect(runMandor(io)).resolves.toBe(EXIT_CODE.usage);
        expect(err.text()).toContain("Unknown option '--colour'");
        expect(err.text()).toContain('Run "mandor run --help" for its options.\n');
    });

    it('runs export, and points an export written wrong at its own help', async () => {
        const help = testIo(['export', '--help']);
        const wrong = testIo(['export', 'Payments']);

        await expect(runMandor(help.io)).resolves.toBe(EXIT_CODE.passed);
        expect(help.out.text()).toBe(EXPORT_USAGE);
        await expect(runMandor(wrong.io)).resolves.toBe(EXIT_CODE.usage);
        expect(wrong.err.text()).toContain('Run "mandor export --help" for its options.\n');
        expect(MAIN_USAGE).toContain('export <address>');
    });

    it('hides a secret the run learned from the message it fails with', async () => {
        const { io, err } = testIo(['launch-tok_cli_secret_value']);

        rememberSessionSecrets(['tok_cli_secret_value']);

        await runMandor(io);
        expect(err.text()).toContain('"launch-[redacted]"');
        expect(err.text()).not.toContain('tok_cli_secret_value');
    });
});
