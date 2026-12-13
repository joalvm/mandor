import type { RequestSendRequest } from '@mandor/ipc';
import type { HttpSend } from '@mandor/schema';

/** A send whose request is already the one that leaves. */
export type HttpSendRequest = Omit<RequestSendRequest, 'request'> & { request: HttpSend };
