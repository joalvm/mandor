/** The description of a schema element as an optional key: absent rather than `null`. */
export function descriptionOf(element: { description?: string | null | undefined }): {
    description?: string;
} {
    const description = element.description ?? undefined;

    return description === undefined ? {} : { description };
}

/** Why a schema element is deprecated, as an optional key: absent when it is not. */
export function deprecationOf(element: { deprecationReason?: string | null | undefined }): {
    deprecation?: string;
} {
    const deprecation = element.deprecationReason ?? undefined;

    return deprecation === undefined ? {} : { deprecation };
}
