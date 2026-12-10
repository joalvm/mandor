import {
    Kind,
    type FieldNode,
    type InlineFragmentNode,
    type SelectionNode,
    type SelectionSetNode,
} from 'graphql';

import type { FieldStep } from '../tree/field-path.js';

/** True for a selection of the field `name`, whatever its alias. */
export function isFieldNamed(selection: SelectionNode, name: string): selection is FieldNode {
    return selection.kind === Kind.FIELD && selection.name.value === name;
}

function isFragmentOn(selection: SelectionNode, typeName: string): selection is InlineFragmentNode {
    return (
        selection.kind === Kind.INLINE_FRAGMENT && selection.typeCondition?.name.value === typeName
    );
}

/**
 * Whether a selection is the one a step names: a field by its name whatever its alias, or an
 * inline fragment by its type. A fragment without a type and a named fragment match no step: the
 * builder does not enter them.
 */
export function matchesStep(
    selection: SelectionNode,
    step: FieldStep,
): selection is FieldNode | InlineFragmentNode {
    return 'field' in step ? isFieldNamed(selection, step.field) : isFragmentOn(selection, step.on);
}

/** Every selection of a field in one set, aliases included. */
export function fieldsNamed(set: SelectionSetNode, name: string): FieldNode[] {
    return set.selections.filter((selection) => isFieldNamed(selection, name));
}

/** True for the `__typename` a composite field enters with so its set is never empty. */
export function isTypename(selection: SelectionNode): boolean {
    return isFieldNamed(selection, '__typename');
}
