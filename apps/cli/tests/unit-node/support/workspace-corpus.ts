import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { WORKSPACE_CONTRACT_REVISION } from '@mandor/schema';
import { z } from 'zod';

/** The contract of the workspace file that ships with the format, at the revision this build writes. */
const CONTRACT = fileURLToPath(
    new URL('../../../../../packages/interop-formats/contract/workspace/', import.meta.url),
);

/** A file of the published contract, by the path inside the folder of its revision. */
function contractPath(...inside: string[]): string {
    return join(CONTRACT, WORKSPACE_CONTRACT_REVISION, ...inside);
}

/** One file of the corpus of conformance and what the contract says of it. */
const CaseSchema = z.object({
    file: z.string(),
    valid: z.boolean(),
    problemAt: z.string().optional(),
});

type CorpusCase = z.infer<typeof CaseSchema> & { path: string };

/** Every case of the corpus, with the absolute path of its file. */
export function corpusCases(): CorpusCase[] {
    const cases = z
        .array(CaseSchema)
        .parse(JSON.parse(readFileSync(contractPath('conformance', 'cases.json'), 'utf8')));

    return cases.map((given) => ({ ...given, path: contractPath('conformance', given.file) }));
}

/** The text of a file of the corpus, by the path `cases.json` gives it. */
export function corpusText(file: string): string {
    return readFileSync(contractPath('conformance', file), 'utf8');
}

/** The JSON Schema of the workspace file as the format publishes it, at the revision this build writes. */
export function publishedSchemaText(): string {
    return readFileSync(contractPath('workspace.schema.json'), 'utf8');
}
