import {
    isAbstractType,
    isEnumType,
    isInputObjectType,
    isInterfaceType,
    isObjectType,
    isUnionType,
    type GraphQLField,
    type GraphQLInputField,
    type GraphQLNamedType,
    type GraphQLSchema,
} from 'graphql';

import { deprecationOf, descriptionOf } from '../tree/notes-of.js';
import { treeArgumentOf, type TreeArgument } from '../tree/tree-argument.js';

type TypeKind = 'object' | 'interface' | 'union' | 'enum' | 'input' | 'scalar';

/** One field of a type, or of an input: an input field has no arguments. */
export type TypeDocsField = {
    name: string;
    typeLabel: string;
    args: TreeArgument[];
    description?: string;
    deprecation?: string;
};

/** One value of an enum. */
export type TypeDocsValue = { name: string; description?: string; deprecation?: string };

/** What the docs show of one type; the lists a kind does not have are empty. */
export type TypeDocs = {
    name: string;
    kind: TypeKind;
    description?: string;
    fields: TypeDocsField[];
    enumValues: TypeDocsValue[];
    /** The concrete types of an interface or a union. */
    possibleTypes: string[];
    /** The interfaces an object or an interface implements. */
    interfaces: string[];
};

/** Every kind but the scalar, which is what a named type is when it is none of these. */
const KINDS: readonly { kind: TypeKind; is: (type: GraphQLNamedType) => boolean }[] = [
    { kind: 'object', is: isObjectType },
    { kind: 'interface', is: isInterfaceType },
    { kind: 'union', is: isUnionType },
    { kind: 'enum', is: isEnumType },
    { kind: 'input', is: isInputObjectType },
];

function kindOf(type: GraphQLNamedType): TypeKind {
    return KINDS.find(({ is }) => is(type))?.kind ?? 'scalar';
}

function docsFieldOf(field: GraphQLField<unknown, unknown> | GraphQLInputField): TypeDocsField {
    return {
        name: field.name,
        typeLabel: String(field.type),
        args: 'args' in field ? field.args.map(treeArgumentOf) : [],
        ...descriptionOf(field),
        ...deprecationOf(field),
    };
}

function fieldsOfType(type: GraphQLNamedType): TypeDocsField[] {
    return isObjectType(type) || isInterfaceType(type) || isInputObjectType(type)
        ? Object.values(type.getFields()).map(docsFieldOf)
        : [];
}

function valuesOfType(type: GraphQLNamedType): TypeDocsValue[] {
    return isEnumType(type)
        ? type.getValues().map((value) => ({
              name: value.name,
              ...descriptionOf(value),
              ...deprecationOf(value),
          }))
        : [];
}

function interfacesOfType(type: GraphQLNamedType): string[] {
    return isObjectType(type) || isInterfaceType(type)
        ? type.getInterfaces().map(({ name }) => name)
        : [];
}

/** One type as the docs show it; `undefined` when the schema has no type by that name. */
export function typeDocsOf(schema: GraphQLSchema, typeName: string): TypeDocs | undefined {
    const type = schema.getType(typeName) ?? undefined;

    if (type === undefined) {
        return undefined;
    }

    return {
        name: type.name,
        kind: kindOf(type),
        ...descriptionOf(type),
        fields: fieldsOfType(type),
        enumValues: valuesOfType(type),
        possibleTypes: isAbstractType(type)
            ? schema.getPossibleTypes(type).map(({ name }) => name)
            : [],
        interfaces: interfacesOfType(type),
    };
}
