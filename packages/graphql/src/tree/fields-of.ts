import {
    getNamedType,
    isAbstractType,
    isInterfaceType,
    isLeafType,
    isObjectType,
    type GraphQLNamedType,
    type GraphQLSchema,
} from 'graphql';

import type { FieldPath, OperationKind } from './field-path.js';
import { deprecationOf, descriptionOf } from './notes-of.js';
import { treeArgumentOf, type TreeArgument } from './tree-argument.js';
import { typeAt, type SchemaField } from './type-at.js';

/** One child of a level of the tree: a field, or a fragment on a concrete type of an abstract one. */
export type TreeNode =
    | {
          kind: 'field';
          name: string;
          typeLabel: string;
          /** A scalar or an enum: nothing below it to select. */
          leaf: boolean;
          args: TreeArgument[];
          description?: string;
          deprecation?: string;
      }
    | { kind: 'on'; typeName: string };

function fieldNodeOf(field: SchemaField): TreeNode {
    return {
        kind: 'field',
        name: field.name,
        typeLabel: String(field.type),
        leaf: isLeafType(getNamedType(field.type)),
        args: field.args.map(treeArgumentOf),
        ...descriptionOf(field),
        ...deprecationOf(field),
    };
}

function fieldNodesOf(type: GraphQLNamedType): TreeNode[] {
    return isObjectType(type) || isInterfaceType(type)
        ? Object.values(type.getFields()).map(fieldNodeOf)
        : [];
}

function fragmentNodesOf(schema: GraphQLSchema, type: GraphQLNamedType): TreeNode[] {
    return isAbstractType(type)
        ? schema
              .getPossibleTypes(type)
              .map((concrete): TreeNode => ({ kind: 'on', typeName: concrete.name }))
        : [];
}

/**
 * The children of one level: its fields, then a fragment per concrete type when the level is an
 * interface or a union. `undefined` when the path no longer exists in this schema.
 */
export function fieldsOf(
    schema: GraphQLSchema,
    operation: OperationKind,
    path: FieldPath,
): TreeNode[] | undefined {
    const type = typeAt(schema, operation, path);

    return type === undefined
        ? undefined
        : [...fieldNodesOf(type), ...fragmentNodesOf(schema, type)];
}
