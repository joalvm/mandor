import { operationsOf, type GraphqlOperation } from '../document/operations-of.js';
import type { OperationKind } from '../docs/roots-of.js';

/**
 * The name that goes with the document: the chosen one, or the first named operation of several,
 * since a server refuses several operations without a name. One operation needs none.
 */
export function sentNameOf(operations: readonly GraphqlOperation[], chosen: string): string {
    const [first] = operations.flatMap(({ name }) => (name === null ? [] : [name]));

    if (chosen !== '' || operations.length < 2 || first === undefined) {
        return chosen;
    }

    return first;
}

/** The operation that will run: the named one, or the only one the document has. */
export function chosenOf(
    operations: readonly GraphqlOperation[],
    name: string,
): GraphqlOperation | undefined {
    if (name !== '') {
        return operations.find((operation) => operation.name === name);
    }

    return operations.length === 1 ? operations[0] : undefined;
}

/**
 * The name of the operation a send of the document runs: the chosen one, the only one, or the
 * first named of several. Nothing when that operation has no name, is not in the document or the
 * document does not parse: a row of the history says it only when there is a name to say.
 */
export function runOperationName(query: string, chosen: string | undefined): string | undefined {
    return runChoiceOf(query, chosen)?.name;
}

/** What a document offers to run: how many operations it holds, and the name of the one that runs. */
export type RunChoice = {
    name: string | undefined;
    operations: number;
};

/**
 * What a document offers to run, read in one parse: how many operations it holds, fragments
 * apart, and the name of the one a send runs, by the rule of `runOperationName`. Nothing for a
 * document that does not parse.
 */
export function runChoiceOf(query: string, chosen: string | undefined): RunChoice | null {
    const parsed = operationsOf(query);

    if (!parsed.ok) {
        return null;
    }

    const name = sentNameOf(parsed.operations, chosen ?? '');

    return {
        name: chosenOf(parsed.operations, name)?.name ?? undefined,
        operations: parsed.operations.length,
    };
}

/**
 * What the operation a send of the document runs does, chosen by the same rule as its name.
 * Nothing when the document does not parse, has no operations, or none of them can be told: the
 * server runs nothing then, or refuses it, and a caller that has to decide on the kind takes the
 * safe side.
 */
export function runOperationKind(query: string, chosen: string | undefined): OperationKind | null {
    const parsed = operationsOf(query);

    if (!parsed.ok) {
        return null;
    }

    const name = sentNameOf(parsed.operations, chosen ?? '');

    return chosenOf(parsed.operations, name)?.kind ?? null;
}
