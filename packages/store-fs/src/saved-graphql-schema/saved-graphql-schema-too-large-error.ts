/** The SDL of a saved schema is past what may be read, and was refused before reading it. */
export class SavedGraphqlSchemaTooLargeError extends Error {
    constructor(
        readonly id: string,
        readonly bytes: number,
        readonly maxBytes: number,
    ) {
        super(
            `The GraphQL schema ${id} has ${String(bytes)} bytes, past the ${String(maxBytes)} it may have`,
        );
        this.name = 'SavedGraphqlSchemaTooLargeError';
    }
}
