/** What an operation does, the way GraphQL names it. */
export type OperationKind = 'query' | 'mutation' | 'subscription';

/** One step: a field, or an inline fragment on one concrete type of an abstract type. */
export type FieldStep = { field: string } | { on: string };

/** The steps from the root of an operation down to one place of the tree. */
export type FieldPath = readonly FieldStep[];

function stepKey(step: FieldStep): string {
    return 'field' in step ? step.field : `on:${step.on}`;
}

/** The key of a path in the tree: `hero/on:Droid/primaryFunction`. */
export function pathKey(path: FieldPath): string {
    return path.map(stepKey).join('/');
}

/** The key of one argument of the field a path ends in: `hero(episode)`. */
export function argumentKey(path: FieldPath, argument: string): string {
    return `${pathKey(path)}(${argument})`;
}
