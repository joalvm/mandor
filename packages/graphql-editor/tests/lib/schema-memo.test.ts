import { buildSchema } from 'graphql';
import { describe, expect, it, vi } from 'vitest';

import { memoSchema, sharedAnswer } from '../../src/lib/schema-memo.js';
import { graphqlCacheOf } from '../support/graphql-cache.js';

const SCHEMA = buildSchema('type Query { a: Int }');

describe('the schemas a window keeps built', () => {
    it('builds a version once, and hands the same schema to whoever reads it again', () => {
        const build = vi.fn(() => SCHEMA);

        const first = memoSchema('memo:once', build);
        const second = memoSchema('memo:once', build);

        expect(build).toHaveBeenCalledTimes(1);
        expect(second).toBe(first);
    });

    it('builds again when the version changes', () => {
        const build = vi.fn(() => buildSchema('type Query { b: Int }'));

        memoSchema('memo:v1', build);
        memoSchema('memo:v2', build);

        expect(build).toHaveBeenCalledTimes(2);
    });

    it('keeps a source that builds nothing, so a broken one is not built at every render', () => {
        const build = vi.fn(() => null);

        expect(memoSchema('memo:broken', build)).toBeNull();
        expect(memoSchema('memo:broken', build)).toBeNull();
        expect(build).toHaveBeenCalledTimes(1);
    });

    it('keeps four at most, letting go of the one read longest ago', () => {
        const build = vi.fn(() => SCHEMA);

        for (const version of ['memo:a', 'memo:b', 'memo:c', 'memo:d']) {
            memoSchema(version, build);
        }

        memoSchema('memo:a', build);
        memoSchema('memo:e', build);
        build.mockClear();
        memoSchema('memo:a', build);
        memoSchema('memo:b', build);

        expect(build).toHaveBeenCalledTimes(1);
    });

    it('hands every tab the first copy kept of what a server answered at a version', () => {
        const first = graphqlCacheOf('type Query { a: Int }');
        const copy = structuredClone(first);

        expect(sharedAnswer('memo:answer', first)).toBe(first);
        expect(sharedAnswer('memo:answer', copy)).toBe(first);
    });
});
