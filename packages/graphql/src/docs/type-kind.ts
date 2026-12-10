import {
    isEnumType,
    isInputObjectType,
    isInterfaceType,
    isObjectType,
    isUnionType,
    type GraphQLNamedType,
} from 'graphql';

/** What a named type is, as the docs badge it. */
export type TypeKind = 'object' | 'interface' | 'union' | 'enum' | 'input' | 'scalar';

/** Every kind but the scalar, which is what a named type is when it is none of these. */
const KINDS: readonly { kind: TypeKind; is: (type: GraphQLNamedType) => boolean }[] = [
    { kind: 'object', is: isObjectType },
    { kind: 'interface', is: isInterfaceType },
    { kind: 'union', is: isUnionType },
    { kind: 'enum', is: isEnumType },
    { kind: 'input', is: isInputObjectType },
];

/** The kind of a named type. */
export function kindOf(type: GraphQLNamedType): TypeKind {
    return KINDS.find(({ is }) => is(type))?.kind ?? 'scalar';
}
