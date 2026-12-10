import { visit, type FieldNode, type InlineFragmentNode } from 'graphql';

import { argumentKey, pathKey, type FieldStep, type OperationKind } from '../tree/field-path.js';
import { parseQuery, type BuilderText } from './builder-document.js';
import { currentOperation } from './operation-choice.js';
import { argumentsOf } from './parsed-node.js';

/** The operation in course and the keys (`pathKey`, `argumentKey`) the tree shows marked in it. */
export type SelectedPaths = { operation: OperationKind | undefined; keys: ReadonlySet<string> };

const NONE: SelectedPaths = { operation: undefined, keys: new Set() };

/**
 * What the current operation selects, read off the document alone: a field the schema lost is
 * still a key. Named fragments and fragments without a type are opaque, as the builder leaves
 * them; a query that does not parse marks nothing.
 */
export function selectedPathsOf(text: BuilderText): SelectedPaths {
    const parsed = parseQuery(text.query);
    const current = parsed.ok ? currentOperation(parsed.document, text.operationName) : undefined;
    const keys = new Set<string>();
    const path: FieldStep[] = [];

    if (current === undefined) {
        return NONE;
    }

    visit(current.selectionSet, {
        Field: {
            enter(field: FieldNode) {
                path.push({ field: field.name.value });
                keys.add(pathKey(path));

                for (const argument of argumentsOf(field)) {
                    keys.add(argumentKey(path, argument.name.value));
                }
            },
            leave() {
                path.pop();
            },
        },
        InlineFragment: {
            enter(fragment: InlineFragmentNode) {
                if (fragment.typeCondition === undefined) {
                    return false;
                }

                path.push({ on: fragment.typeCondition.name.value });
                keys.add(pathKey(path));

                return undefined;
            },
            leave() {
                path.pop();
            },
        },
    });

    return { operation: current.operation, keys };
}
