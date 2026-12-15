import type { GraphqlPayload } from '../graphql/graphql-protocol.js';
import { OperationError } from './operation-error.js';

/** Where the caller of a silent operation waits for what the server answers. */
export type Answer = {
    resolve: (payload: unknown) => void;
    reject: (error: OperationError) => void;
    answered: boolean;
};

/** An operation that is alive on a connection: what it asked, and who it answers to. */
export type LiveOperation = {
    payload: GraphqlPayload;
    origin: string | undefined;
    /** A silent operation answers its caller; absent, it answers the timeline. */
    answer: Answer | undefined;
    /**
     * Whether a new socket asks for it again. A write sent twice is done twice, so only what can
     * be asked twice resumes; the rest leaves the book when its socket is lost.
     */
    resume: boolean;
};

/** The operations alive on a GraphQL socket, by the name the server knows them by. */
export type OperationBook = Map<string, LiveOperation>;

/** The callers waiting on a socket that is gone will not hear: they are told so. */
export function rejectAnswers(book: OperationBook): void {
    for (const [id, operation] of book) {
        if (operation.answer !== undefined) {
            book.delete(id);
            operation.answer.reject(new OperationError('connection-lost'));
        }
    }
}

/** Forgets every operation of a connection that is going away or being replaced. */
export function forgetOperations(book: OperationBook): void {
    rejectAnswers(book);
    book.clear();
}
