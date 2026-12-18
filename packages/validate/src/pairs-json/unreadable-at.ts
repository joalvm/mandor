/**
 * Where a text stopped reading: the span of the token it could not take, and whether that is a
 * line that turns a row off inside a value that holds no rows, which has nowhere to be kept.
 */
export type UnreadableAt = { from: number; offRow: boolean; to: number };
