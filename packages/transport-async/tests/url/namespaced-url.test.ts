import { describe, expect, it } from 'vitest';

import { namespacedUrl } from '../../src/url/namespaced-url.js';

describe('namespacedUrl', () => {
    it.each([
        ['http://h:1', 'http://h:1/chat'],
        ['http://h:1/', 'http://h:1/chat'],
        ['http://h:1?a=1', 'http://h:1/chat?a=1'],
        ['http://h:1/?a=1', 'http://h:1/chat?a=1'],
        ['https://h/chat?a=1', 'https://h/chat?a=1'],
        ['https://h/chat/?a=1', 'https://h/chat?a=1'],
        ['http://h/api/?a=1#top', 'http://h/api/chat?a=1#top'],
        ['http://h/?to=/chat', 'http://h/chat?to=/chat'],
        ['http://h/?a=1&q=/', 'http://h/chat?a=1&q=/'],
        ['http://chat', 'http://chat/chat'],
    ])('puts the namespace in the path of %s', (url, joining) => {
        expect(namespacedUrl(url, '/chat')).toBe(joining);
    });

    it.each([undefined, '/'])('leaves the address as typed for the namespace %s', (namespace) => {
        expect(namespacedUrl('http://h/chat/?a=1', namespace)).toBe('http://h/chat/?a=1');
    });
});
