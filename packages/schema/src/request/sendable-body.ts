import type { GraphqlBlock } from '../graphql/graphql-block.js';
import type { RequestBody } from './request-body.js';

/**
 * A body as it leaves over HTTP: one of a request of HTTP, or the operation of a GraphQL request.
 * The formats that keep GraphQL as a body speak this too.
 */
export type SendableBody = RequestBody | ({ type: 'graphql' } & GraphqlBlock);

/** The body of one type; an intersection for the reason `RequestBodyOf` is one. */
export type SendableBodyOf<T extends SendableBody['type']> = SendableBody & { type: T };
