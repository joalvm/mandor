import { parse, type DefinitionNode } from 'graphql';

function namedHolding(definition: DefinitionNode, offset: number): string[] {
    const { loc } = definition;
    const holds = loc !== undefined && loc.start <= offset && offset <= loc.end;

    if (definition.kind !== 'OperationDefinition' || !holds) {
        return [];
    }

    return definition.name === undefined ? [] : [definition.name.value];
}

/**
 * The operation the caret picks, as in GraphiQL: the named one whose text holds it. Only a
 * document of several operations has a choice to make; between them, in a fragment or in a
 * document that does not parse, the caret picks nothing and the last choice stands.
 */
export function operationAt(query: string, offset: number): string | undefined {
    try {
        const { definitions } = parse(query);
        const operations = definitions.filter(({ kind }) => kind === 'OperationDefinition');

        if (operations.length < 2) {
            return undefined;
        }

        return operations.flatMap((definition) => namedHolding(definition, offset))[0];
    } catch {
        return undefined;
    }
}
