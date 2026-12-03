import { STATUS_CODES } from 'node:http';

import type { Output, Tone } from '../cli/cli-io.js';

/** The tone of a status by its class: the hundreds it falls in. */
const TONES: Partial<Record<number, Tone>> = { 2: 'green', 3: 'cyan', 4: 'yellow', 5: 'red' };

/** The status of an answer as a person reads it, `201 Created`, toned by its class; a dash for none. */
export function statusText(status: number | null, output: Output): string {
    if (status === null) {
        return output.paint('dim', '—');
    }

    const reason = STATUS_CODES[status];
    const text = reason === undefined ? String(status) : `${String(status)} ${reason}`;

    return output.paint(TONES[Math.floor(status / 100)] ?? 'dim', text);
}
