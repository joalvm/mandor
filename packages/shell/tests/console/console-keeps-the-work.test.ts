import { success } from '@mandor/ipc';
import { windowBridge } from '@mandor/ipc/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { consoleStore } from '../../src/console/console-store.js';
import { reportFault } from '../../src/fault/report-fault.js';
import { recordNotice } from '../../src/record-notice.js';

beforeEach(() => {
    consoleStore.getState().clear();
    windowBridge().log.write = () => Promise.resolve(success({}));
});

// The console keeps what the person's work said: requests, tests, imports. Nothing else.
describe('what the window itself says, kept out of the console', () => {
    it('sends a fault of the window to the log and writes nothing in the console', () => {
        const written: unknown[] = [];

        windowBridge().log.write = (entry) => {
            written.push(entry);

            return Promise.resolve(success({}));
        };

        reportFault('window-error', new Error('ResizeObserver loop'));

        expect(written).toHaveLength(1);
        expect(consoleStore.getState().entries).toEqual([]);
    });

    it('keeps a notice on the bell and writes nothing in the console', () => {
        recordNotice({ tone: 'error', title: 'No se pudo guardar', detail: 'EACCES' });

        expect(consoleStore.getState().entries).toEqual([]);
    });
});
