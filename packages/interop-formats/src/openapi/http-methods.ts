/** The operations a path item has had since 3.0, as the document writes them. */
const METHODS_OF_3_1 = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/** The operations only a 3.2 document can say: one that writes any of them is a 3.2 document. */
export const METHODS_SINCE_3_2: readonly string[] = ['query'];

/**
 * The keys of a path item that are an operation, as the document writes them: the methods the
 * document has an operation for, and the only ones a request has to travel under to be written.
 */
export const HTTP_METHODS = [...METHODS_OF_3_1, ...METHODS_SINCE_3_2];
