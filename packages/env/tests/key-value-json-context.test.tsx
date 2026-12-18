import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    useKeyValueJsonEditor,
    useKeyValueJsonView,
} from '../src/components/key-value-json/key-value-json-context.js';

describe('a part of the JSON view drawn outside it', () => {
    it('is refused when it reads the view', () => {
        expect(() => {
            renderHook(() => useKeyValueJsonView());
        }).toThrow('KeyValueJsonText y KeyValueJsonActions fuera de KeyValueJson');
    });

    it('is refused when it reads the editor of the text', () => {
        expect(() => {
            renderHook(() => useKeyValueJsonEditor());
        }).toThrow('KeyValueJsonText fuera de KeyValueJson');
    });
});
