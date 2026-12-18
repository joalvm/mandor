/**
 * A ceiling on how many asynchronous jobs run at once.
 *
 * `runPool(jobs, size)` starts `size` jobs, and each one that ends makes room for the next, until
 * none is left. It answers once every job has ended, with one entry for each in the order the jobs
 * came, not the order they ended in: `{ status: 'fulfilled', value }` or
 * `{ status: 'rejected', reason }`. A job that fails does not stop the others, so a run reports
 * every problem it finds; `valuesOf` is for the caller that would rather throw the first, and
 * `poolSize` is how many a machine can hold when each job can grow to a given memory.
 */

async function settle(job) {
    try {
        return { status: 'fulfilled', value: await job() };
    } catch (reason) {
        return { status: 'rejected', reason };
    }
}

/**
 * @template T
 * @param {readonly (() => Promise<T> | T)[]} jobs
 * @param {number} size how many run at once, at least one
 * @returns {Promise<PromiseSettledResult<T>[]>}
 */
export async function runPool(jobs, size) {
    if (!Number.isInteger(size) || size < 1) {
        throw new RangeError(`a pool runs one job at least at a time, not ${String(size)}`);
    }

    const settled = new Array(jobs.length);
    let next = 0;

    async function work() {
        while (next < jobs.length) {
            const index = next;

            next += 1;
            settled[index] = await settle(jobs[index]);
        }
    }

    await Promise.all(Array.from({ length: Math.min(size, jobs.length) }, work));

    return settled;
}

/**
 * What the jobs answered, in order, or the reason of the first one that failed.
 *
 * @template T
 * @param {readonly PromiseSettledResult<T>[]} results
 * @returns {T[]}
 */
export function valuesOf(results) {
    return results.map((result) => {
        if (result.status === 'rejected') {
            throw result.reason;
        }

        return result.value;
    });
}

/**
 * How many jobs may run at once when each can grow to `each` bytes: as many as there are cores
 * and as the memory holds, and one at least.
 *
 * @param {{ cores: number, memory: number, each: number }} machine
 * @returns {number}
 */
export function poolSize({ cores, memory, each }) {
    return Math.max(1, Math.min(cores, Math.floor(memory / each)));
}
