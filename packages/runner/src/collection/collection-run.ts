import { errorCodeSchema } from '@mandor/ipc';
import { chainLogSchema, scriptTestSchema } from '@mandor/schema';
import { z } from 'zod';

/** Why a request of a run did not answer, or what ended the scripts of its answer. */
const stepErrorSchema = z.object({ code: errorCodeSchema, message: z.string() }).strict();

/**
 * One request of a run, told by names and never by a path of the disk: what a terminal prints, a
 * CI file keeps and an agent reads. `id` is where it lives in its collection, the handle to run it
 * again.
 */
export const collectionRunStepSchema = z
    .object({
        id: z.string(),
        name: z.string(),
        /** The names from the collection down to the request, the request last. */
        trail: z.array(z.string()),
        /** The method the request wears in its collection; null when the tree shows it none. */
        method: z.string().nullable(),
        /** The status the server answered with; null when no answer came. */
        status: z.number().int().nullable(),
        /** From the first script before it to the last one of its answer, in whole milliseconds. */
        durationMs: z.number().int().nonnegative(),
        tests: z.array(scriptTestSchema),
        /** What its scripts wrote to the console, and what the run said of them, in order. */
        logs: z.array(chainLogSchema),
        error: stepErrorSchema.nullable(),
        /** An answer came, no test of it failed and no script of it ended in an error. */
        passed: z.boolean(),
    })
    .strict();

export type CollectionRunStep = z.infer<typeof collectionRunStepSchema>;

/**
 * A file under the target that could not be read: what it held is not known, it never ran, and so
 * the run cannot pass. Named by its place in the collection and the name it carries.
 */
const unreadableSchema = z
    .object({ id: z.string(), name: z.string(), message: z.string() })
    .strict();

export const collectionRunSchema = z
    .object({
        steps: z.array(collectionRunStepSchema),
        unreadable: z.array(unreadableSchema),
        totals: z
            .object({
                requests: z.number().int().nonnegative(),
                failed: z.number().int().nonnegative(),
                tests: z.number().int().nonnegative(),
                testsFailed: z.number().int().nonnegative(),
            })
            .strict(),
        /** In whole milliseconds: a fraction of one is noise a report only carries. */
        durationMs: z.number().int().nonnegative(),
        /** What ended the run before its last request: the first failure, or a cancel. */
        stopped: z.enum(['bail', 'cancelled']).nullable(),
        /** Every request ran and passed, and none was left unread. */
        passed: z.boolean(),
    })
    .strict();

export type CollectionRun = z.infer<typeof collectionRunSchema>;

/** What a run tells as it goes, so a terminal can draw it live. */
export type CollectionRunEvent =
    | {
          kind: 'started';
          id: string;
          name: string;
          trail: string[];
          method: string | null;
          /** Zero based, out of `total`. */
          index: number;
          total: number;
      }
    | { kind: 'finished'; step: CollectionRunStep };
