import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Writes `count` files no commit holds, as a crash or a closed app leaves them. */
export async function leaveOut(root: string, count: number): Promise<void> {
    await Promise.all(
        Array.from({ length: count }, (_unused, index) =>
            writeFile(join(root, `note-${String(index)}.txt`), 'left out\n', 'utf8'),
        ),
    );
}
