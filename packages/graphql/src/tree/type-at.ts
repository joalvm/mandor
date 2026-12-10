import {
    getNamedType,
    isAbstractType,
    isInterfaceType,
    isObjectType,
    type GraphQLField,
    type GraphQLNamedType,
    type GraphQLSchema,
} from 'graphql';

import type { FieldPath, FieldStep, OperationKind } from './field-path.js';

/** A field of a schema, the way graphql types it when nothing is known of its resolver. */
export type SchemaField = GraphQLField<unknown, unknown>;

/** Where a path that ends in a field lands: the steps above it, its name and its definition. */
export type FieldAt = { parents: FieldPath; name: string; field: SchemaField };

function fieldOf(type: GraphQLNamedType, name: string): SchemaField | undefined {
    if (!isObjectType(type) && !isInterfaceType(type)) {
        return undefined;
    }

    return Object.values(type.getFields()).find((field) => field.name === name);
}

function stepFrom(
    schema: GraphQLSchema,
    type: GraphQLNamedType,
    step: FieldStep,
): GraphQLNamedType | undefined {
    if ('field' in step) {
        const field = fieldOf(type, step.field);

        return field === undefined ? undefined : getNamedType(field.type);
    }

    const concrete = schema.getType(step.on);

    return isAbstractType(type) && isObjectType(concrete) && schema.isSubType(type, concrete)
        ? concrete
        : undefined;
}

/** The type a path lands on from the root of an operation; `undefined` when the schema has no such way. */
export function typeAt(
    schema: GraphQLSchema,
    operation: OperationKind,
    path: FieldPath,
): GraphQLNamedType | undefined {
    const root: GraphQLNamedType | undefined = schema.getRootType(operation) ?? undefined;

    return path.reduce<GraphQLNamedType | undefined>(
        (type, step) => (type === undefined ? undefined : stepFrom(schema, type, step)),
        root,
    );
}

/** The field a path ends in; `undefined` when the path ends in a fragment or the schema lost it. */
export function fieldAt(
    schema: GraphQLSchema,
    operation: OperationKind,
    path: FieldPath,
): FieldAt | undefined {
    const last = path.at(-1);
    const parents = path.slice(0, -1);
    const parent = typeAt(schema, operation, parents);

    if (last === undefined || !('field' in last) || parent === undefined) {
        return undefined;
    }

    const field = fieldOf(parent, last.field);

    return field === undefined ? undefined : { parents, name: last.field, field };
}
