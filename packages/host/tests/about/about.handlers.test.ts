import { CHANNELS, type AppAbout } from '@mandor/ipc';
import { describe, expect, it, vi } from 'vitest';

import { registerAboutHandlers } from '../../src/about/about.handlers.js';
import { spyIpc } from '../../src/testing/handler-harness.js';

const ABOUT: AppAbout = {
    arch: 'x64',
    chrome: '140.0.0.0',
    electron: '40.0.0',
    icon: '',
    name: 'Mandor Realtime',
    node: '24.0.0',
    platform: 'win32',
    system: '10.0.26100',
    version: '0.1.0',
};

type Overrides = {
    diagnostics?: () => Promise<string>;
    showLicenses?: () => Promise<string>;
};

function registered(overrides: Overrides = {}) {
    const ipc = spyIpc();
    const dispose = registerAboutHandlers(ipc, {
        about: () => ABOUT,
        diagnostics: () => Promise.resolve('Mandor Realtime 0.1.0'),
        showLicenses: () => Promise.resolve(''),
        ...overrides,
    });

    return { dispose, ipc };
}

describe('the About handlers', () => {
    it('tell who the app is, as the process reports it', async () => {
        await expect(registered().ipc.call(CHANNELS.appAbout)).resolves.toEqual({
            ok: true,
            value: ABOUT,
        });
    });

    it('refuse a question that carries anything', async () => {
        const { ipc } = registered();

        await expect(ipc.call(CHANNELS.appAbout, { path: 'C:/' })).resolves.toMatchObject({
            ok: false,
            error: { code: 'bad-request' },
        });
        await expect(ipc.call(CHANNELS.appOpenLicenses, { path: 'C:/' })).resolves.toMatchObject({
            ok: false,
            error: { code: 'bad-request' },
        });
        await expect(ipc.call(CHANNELS.appDiagnostics, { path: 'C:/' })).resolves.toMatchObject({
            ok: false,
            error: { code: 'bad-request' },
        });
    });

    it('show the licenses and answer with nothing to say', async () => {
        const showLicenses = vi.fn(() => Promise.resolve(''));
        const { ipc } = registered({ showLicenses });

        await expect(ipc.call(CHANNELS.appOpenLicenses)).resolves.toEqual({ ok: true, value: {} });
        expect(showLicenses).toHaveBeenCalledOnce();
    });

    it('answer why the licenses could not be shown', async () => {
        const { ipc } = registered({ showLicenses: () => Promise.resolve('no such file') });

        await expect(ipc.call(CHANNELS.appOpenLicenses)).resolves.toEqual({
            ok: false,
            error: { code: 'unknown', message: 'no such file' },
        });
    });

    it('hand over the text of the diagnostics, as it was composed', async () => {
        const diagnostics = vi.fn(() => Promise.resolve('Mandor Realtime 0.1.0\n\nNo log lines.'));
        const { ipc } = registered({ diagnostics });

        await expect(ipc.call(CHANNELS.appDiagnostics)).resolves.toEqual({
            ok: true,
            value: { text: 'Mandor Realtime 0.1.0\n\nNo log lines.' },
        });
        expect(diagnostics).toHaveBeenCalledOnce();
    });

    it('compose nothing for a question that carries anything', async () => {
        const diagnostics = vi.fn(() => Promise.resolve('never'));
        const { ipc } = registered({ diagnostics });

        await ipc.call(CHANNELS.appDiagnostics, { lines: 5000 });

        expect(diagnostics).not.toHaveBeenCalled();
    });

    /** What went wrong is for the log and for the one who reads it; the window only needs a code. */
    it('answer a failure when the diagnostics cannot be composed', async () => {
        const { ipc } = registered({ diagnostics: () => Promise.reject(new Error('disk gone')) });

        await expect(ipc.call(CHANNELS.appDiagnostics)).resolves.toEqual({
            ok: false,
            error: { code: 'unknown', message: 'Error: disk gone' },
        });
    });

    it('leave no channel registered once disposed', () => {
        const { dispose, ipc } = registered();

        dispose();

        expect(ipc.registered()).toEqual([]);
    });
});
