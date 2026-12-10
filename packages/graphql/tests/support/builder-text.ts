import type { BuilderResult, BuilderText } from '../../src/builder/builder-document.js';
import type { FieldPath, FieldStep } from '../../src/tree/field-path.js';

/** A query written one line per argument, the way it reads in an editor. */
export function lines(...written: string[]): string {
    return written.join('\n');
}

function stepOf(written: string): FieldStep {
    return written.startsWith('on:') ? { on: written.slice('on:'.length) } : { field: written };
}

/** A path written the way `pathKey` writes it: `hero/on:Droid/primaryFunction`. */
export function pathOf(written: string): FieldPath {
    return written === '' ? [] : written.split('/').map(stepOf);
}

/** The text an edit left, or a failure that names why the builder refused. */
export function textOf(result: BuilderResult): BuilderText {
    if (!result.ok) {
        throw new Error(`The builder refused the edit: ${result.reason}`);
    }

    return result.text;
}
