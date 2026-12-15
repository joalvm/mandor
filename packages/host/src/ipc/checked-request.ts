import { failure, success, type ErrorCode, type Result } from '@mandor/ipc';
import type { ZodType } from 'zod';

/** One fault the schema found: the place of the request, and what it says there. */
type Fault = { path: readonly PropertyKey[]; message: string };

/**
 * A place of the request whose refusal says more than `bad-request`: the code the person is told
 * with when the contract finds that place at fault, because what is wrong there is theirs to fix.
 */
export type ToldAt = {
    path: readonly PropertyKey[];
    /** What the contract has to say there for this code; any refusal there when left out. */
    message?: string;
    code: ErrorCode;
};

function isAt(path: readonly PropertyKey[], place: readonly PropertyKey[]): boolean {
    return path.length === place.length && path.every((key, index) => key === place[index]);
}

function fits(fault: Fault, place: ToldAt): boolean {
    return (
        isAt(fault.path, place.path) &&
        (place.message === undefined || fault.message === place.message)
    );
}

/** The code of the first place the refusal is at, in the order they are named; `bad-request` if none. */
function refusalCode(faults: readonly Fault[], told: readonly ToldAt[]): ErrorCode {
    const place = told.find((each) => faults.some((fault) => fits(fault, each)));

    return place?.code ?? 'bad-request';
}

/**
 * What the renderer sent, as the schema reads it, or the refusal of a request that is not: a
 * `bad-request`, unless the fault is at a place `told` names with a code of its own.
 */
export function checkedRequest<Input>(
    schema: ZodType<Input>,
    raw: unknown,
    told: readonly ToldAt[] = [],
): Result<Input> {
    const request = schema.safeParse(raw);

    return request.success
        ? success(request.data)
        : failure(refusalCode(request.error.issues, told), request.error.message);
}
