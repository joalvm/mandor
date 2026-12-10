import {
    getNamedType,
    isLeafType,
    type ASTNode,
    type DocumentNode,
    type FieldNode,
    type GraphQLArgument,
    type GraphQLSchema,
    type OperationDefinitionNode,
    type SelectionSetNode,
} from 'graphql';

import type { FieldPath, OperationKind } from '../tree/field-path.js';
import { fieldAt, type FieldAt } from '../tree/type-at.js';
import {
    editedText,
    parseQuery,
    type BuilderResult,
    type BuilderText,
} from './builder-document.js';
import { listRemovals } from './list-removal.js';
import { marking, type Marking } from './marking.js';
import { chosenOperation, currentOperation } from './operation-choice.js';
import { argumentsOf, locOf, spanOf } from './parsed-node.js';
import { sampleValueOf } from './sample-value.js';
import { fieldsNamed, matchesStep } from './step-match.js';
import type { TextEdit } from './text-edits.js';
import { layoutOf } from './text-layout.js';
import { unusedDefinitionEdits } from './unused-variables.js';
import { bindingOf, definitionEdit, type Binding } from './variable-binding.js';
import { withVariable } from './variables-json.js';

/** The argument a click marks or unmarks: the field's root and path, and the argument's name. */
export type ArgumentTarget = { operation: OperationKind; path: FieldPath; argument: string };

/** A field and the argument of it the click is about. */
type ArgumentAt = FieldAt & { argument: GraphQLArgument };

function argumentAt(schema: GraphQLSchema, target: ArgumentTarget): ArgumentAt | undefined {
    const at = fieldAt(schema, target.operation, target.path);
    const argument = at?.field.args.find(({ name }) => name === target.argument);

    return at === undefined || argument === undefined ? undefined : { ...at, argument };
}

/** `episode: $episode` after the arguments the field already has, or in new parentheses after its name. */
function argumentEdit(field: FieldNode, written: string): TextEdit {
    const present = argumentsOf(field);

    if (present.length > 0) {
        const { end } = spanOf(present).last;

        return { start: end, end, text: `, ${written}` };
    }

    const { end } = locOf(field.name);

    return { start: end, end, text: `(${written})` };
}

function definitionOf(at: ArgumentAt, binding: Binding): string {
    return `$${binding.name}: ${String(at.argument.type)}`;
}

/** The definition of the variable in the operation, unless the operation already has it. */
function definitionEdits(
    chosen: OperationDefinitionNode,
    at: ArgumentAt,
    binding: Binding,
): TextEdit[] {
    return binding.defined ? [] : [definitionEdit(chosen, definitionOf(at, binding))];
}

/** The edits that bind the argument in a field already in the query; none when it has the argument. */
function bindingEdits(
    found: FieldNode,
    chosen: OperationDefinitionNode,
    at: ArgumentAt,
    binding: Binding,
): TextEdit[] {
    const present = argumentsOf(found).some(({ name }) => name.value === at.argument.name);

    if (present) {
        return [];
    }

    return [
        argumentEdit(found, `${at.argument.name}: $${binding.name}`),
        ...definitionEdits(chosen, at, binding),
    ];
}

/**
 * What places the argument: a new operation whose header defines the variable, the field added
 * with the argument to an operation that may lack the definition, or the argument added to the
 * field already there.
 */
function placementEdits(
    result: Marking,
    chosen: OperationDefinitionNode | undefined,
    at: ArgumentAt,
    binding: Binding,
): TextEdit[] {
    if (chosen === undefined) {
        return result.edits;
    }

    if (result.found !== undefined) {
        return bindingEdits(result.found, chosen, at, binding);
    }

    return [...result.edits, ...definitionEdits(chosen, at, binding)];
}

function markedArgument(
    text: BuilderText,
    document: DocumentNode,
    operation: OperationKind,
    at: ArgumentAt,
): BuilderResult {
    const chosen = chosenOperation(document, text.operationName, operation);
    const binding = bindingOf(chosen, at.argument);
    const context = {
        text: text.query,
        layout: layoutOf(text.query),
        field: {
            text: `${at.name}(${at.argument.name}: $${binding.name})`,
            leaf: isLeafType(getNamedType(at.field.type)),
        },
    };
    const result = marking(context, document, chosen, {
        operation,
        parents: at.parents,
        name: at.name,
        header: `(${definitionOf(at, binding)})`,
    });
    const edits = placementEdits(result, chosen, at, binding);

    if (edits.length === 0) {
        return editedText(text, edits, result.operationName);
    }

    return editedText(
        text,
        edits,
        result.operationName,
        withVariable(text.variables, binding.name, sampleValueOf(at.argument.type)),
    );
}

/** Every selection of the field along the path, through every alias and every matching fragment. */
function fieldsAlong(set: SelectionSetNode, parents: FieldPath, name: string): FieldNode[] {
    const [step, ...rest] = parents;

    if (step === undefined) {
        return fieldsNamed(set, name);
    }

    return set.selections.flatMap((selection) =>
        matchesStep(selection, step) && selection.selectionSet !== undefined
            ? fieldsAlong(selection.selectionSet, rest, name)
            : [],
    );
}

function unmarkedArgument(
    text: BuilderText,
    document: DocumentNode,
    operation: OperationKind,
    at: ArgumentAt,
): BuilderResult {
    const current = currentOperation(document, text.operationName);

    if (current?.operation !== operation) {
        return editedText(text, [], text.operationName);
    }

    const fields = fieldsAlong(current.selectionSet, at.parents, at.name);
    const removed = fields.flatMap((field) =>
        argumentsOf(field).filter(({ name }) => name.value === at.argument.name),
    );
    const gone = new Set<ASTNode>(removed);

    return editedText(
        text,
        [
            ...fields.flatMap((field) => listRemovals(text.query, argumentsOf(field), gone)),
            ...unusedDefinitionEdits(text.query, current, removed),
        ],
        text.operationName,
    );
}

/**
 * Marks or unmarks an argument of a field. Marking selects the field if it was not, passes it a
 * variable defined in the operation and gives that variable a sample in the variables; unmarking
 * takes the argument out of every selection of the field and the definitions no one else uses.
 */
export function withArgument(
    text: BuilderText,
    schema: GraphQLSchema,
    target: ArgumentTarget,
    selected: boolean,
): BuilderResult {
    const at = argumentAt(schema, target);
    const parsed = parseQuery(text.query);

    if (at === undefined) {
        return { ok: false, reason: 'unknown-path' };
    }

    if (!parsed.ok) {
        return parsed;
    }

    return selected
        ? markedArgument(text, parsed.document, target.operation, at)
        : unmarkedArgument(text, parsed.document, target.operation, at);
}
