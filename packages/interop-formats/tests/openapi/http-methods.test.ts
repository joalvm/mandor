import { describe, expect, it } from 'vitest';

import { HTTP_METHODS, METHODS_SINCE_3_2 } from '../../src/openapi/http-methods.js';

describe('the methods a path item can carry', () => {
    it('are the eight of 3.1 and the QUERY of 3.2, lowercase as the document writes them', () => {
        expect(HTTP_METHODS).toEqual([
            'get',
            'put',
            'post',
            'delete',
            'options',
            'head',
            'patch',
            'trace',
            'query',
        ]);
    });

    it('tells the ones only a 3.2 document can say', () => {
        expect(METHODS_SINCE_3_2).toEqual(['query']);
    });
});
