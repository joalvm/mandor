/**
 * The schema asked for is not there whole. A `.yaml` without its `.graphql`, or the other way
 * round, is what a cut between two writes leaves: it counts as no schema at all.
 */
export class SavedGraphqlSchemaMissingError extends Error {
    constructor(readonly id: string) {
        super(`There is no saved GraphQL schema ${id}`);
        this.name = 'SavedGraphqlSchemaMissingError';
    }
}
