import { z } from 'zod';

import { resultSchema } from '../result/result-schema.js';

/**
 * What a person copies into a report of a fault: the text main composed, secret values and the
 * folder of the person already taken out of it. It is plain text for whoever reads the report,
 * so the window copies it as it comes and decides nothing about what is in it.
 */
export type AppDiagnostics = {
    text: string;
};

/**
 * Asking for the diagnostics takes nothing: main knows where its log is, and a window that could
 * name a file, or how many lines, would be a window that could read what main keeps.
 */
export const appDiagnosticsRequestSchema = z.object({}).strict();

export const appDiagnosticsSchema = z
    .object({ text: z.string() })
    .strict() satisfies z.ZodType<AppDiagnostics>;

export const appDiagnosticsResultSchema = resultSchema(appDiagnosticsSchema);
