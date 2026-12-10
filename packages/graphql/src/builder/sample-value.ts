import {
    getNullableType,
    isEnumType,
    isInputObjectType,
    isListType,
    type GraphQLInputType,
} from 'graphql';

/** The scalars whose sample is not a text; every other scalar, custom ones too, starts as `""`. */
const SCALAR_SAMPLES: ReadonlyMap<string, unknown> = new Map<string, unknown>([
    ['Int', 0],
    ['Float', 0],
    ['Boolean', false],
]);

/** A value of a type for the user to replace: empty, zero, false or the first value of an enum. */
export function sampleValueOf(type: GraphQLInputType): unknown {
    const nullable = getNullableType(type);

    if (isListType(nullable)) {
        return [];
    }

    if (isInputObjectType(nullable)) {
        return {};
    }

    if (isEnumType(nullable)) {
        return nullable.getValues()[0]?.name ?? '';
    }

    return SCALAR_SAMPLES.get(nullable.name) ?? '';
}
