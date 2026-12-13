import { operationsOf, type GraphqlOperation } from '../document/operations-of.js';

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
    const parsed = operationsOf(query);

    if (!parsed.ok) {
        return undefined;
    }

    const name = sentNameOf(parsed.operations, chosen ?? '');

    return chosenOf(parsed.operations, name)?.name ?? undefined;
}
