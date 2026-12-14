import { describe, expect, it } from 'vitest';

import {
    appDiagnosticsRequestSchema,
    appDiagnosticsResultSchema,
    appDiagnosticsSchema,
} from '../../src/app/app-diagnostics.js';

describe('the request for the diagnostics', () => {
    /** The window names no file and no folder: main knows where the log is. */
    it('carries nothing', () => {
        expect(appDiagnosticsRequestSchema.safeParse({}).success).toBe(true);
        expect(
            appDiagnosticsRequestSchema.safeParse({ path: 'C:/Mandor/mandor.log' }).success,
        ).toBe(false);
    });
});

describe('the answer with the diagnostics', () => {
    it('carries the text and nothing else', () => {
        expect(appDiagnosticsSchema.parse({ text: 'Mandor Request 0.1.0' })).toEqual({
            text: 'Mandor Request 0.1.0',
        });
        expect(appDiagnosticsSchema.safeParse({ text: '', file: 'mandor.log' }).success).toBe(
            false,
        );
    });

    it('refuses an answer without the text', () => {
        expect(appDiagnosticsSchema.safeParse({}).success).toBe(false);
        expect(appDiagnosticsSchema.safeParse({ text: 7 }).success).toBe(false);
    });

    it('reads as a wire answer, success or refusal', () => {
        expect(
            appDiagnosticsResultSchema.safeParse({ ok: true, value: { text: 'x' } }).success,
        ).toBe(true);
        expect(
            appDiagnosticsResultSchema.safeParse({
                ok: false,
                error: { code: 'unknown', message: 'x' },
            }).success,
        ).toBe(true);
        expect(appDiagnosticsResultSchema.safeParse({ ok: true, value: {} }).success).toBe(false);
    });
});
