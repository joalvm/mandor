import { describe, expect, it } from 'vitest';

import { authOfOpenCollection, requestAuthOf } from '../../../src/bruno/document/read-oc-auth.js';

describe('authOfOpenCollection', () => {
    it('says nothing for a level that writes no auth', () => {
        expect(authOfOpenCollection(undefined)).toBeUndefined();
        expect(authOfOpenCollection(null)).toBeUndefined();
    });

    it('keeps the word inherit as the type', () => {
        expect(authOfOpenCollection('inherit')).toEqual({ type: 'inherit' });
    });

    it('keeps the fields a scheme wrote and nothing it did not', () => {
        expect(authOfOpenCollection({ type: 'basic', username: 'a', password: 'b' })).toEqual({
            type: 'basic',
            username: 'a',
            password: 'b',
        });
        expect(authOfOpenCollection({ type: 'bearer', token: 't' })).toEqual({
            type: 'bearer',
            token: 't',
        });
        expect(
            authOfOpenCollection({ type: 'apikey', key: 'k', value: 'v', placement: 'query' }),
        ).toEqual({ type: 'apikey', key: 'k', value: 'v', placement: 'query' });
    });

    it('keeps the user and password of digest, and the keys of AWS Signature', () => {
        expect(authOfOpenCollection({ type: 'digest', username: 'a', password: 'b' })).toEqual({
            type: 'digest',
            username: 'a',
            password: 'b',
        });
        expect(
            authOfOpenCollection({
                type: 'awsv4',
                accessKeyId: 'AK',
                secretAccessKey: 'SK',
                sessionToken: 'T',
                service: 's3',
                region: 'eu',
            }),
        ).toEqual({
            type: 'awsv4',
            accessKeyId: 'AK',
            secretAccessKey: 'SK',
            sessionToken: 'T',
            service: 's3',
            region: 'eu',
        });
    });

    it('reads the audience from the parameters of the token request', () => {
        const parameters = [
            { name: 'resource', value: 'x', placement: 'body' },
            { name: 'audience', value: 'https://api.test', placement: 'body' },
        ];

        expect(
            authOfOpenCollection({
                type: 'oauth2',
                additionalParameters: { accessTokenRequest: parameters },
            }),
        ).toMatchObject({ audience: 'https://api.test' });
        expect(
            authOfOpenCollection({
                type: 'oauth2',
                additionalParameters: { accessTokenRequest: [parameters[0] ?? {}] },
            }),
        ).not.toHaveProperty('audience');
    });

    it('flattens the credentials of oauth2 and tells whether it uses PKCE', () => {
        expect(
            authOfOpenCollection({
                type: 'oauth2',
                flow: 'authorization_code',
                accessTokenUrl: 'https://a/token',
                authorizationUrl: 'https://a/auth',
                callbackUrl: 'http://localhost:8080/cb',
                scope: 'read',
                credentials: { clientId: 'id', clientSecret: 's', placement: 'body' },
                pkce: {},
            }),
        ).toEqual({
            type: 'oauth2',
            flow: 'authorization_code',
            accessTokenUrl: 'https://a/token',
            authorizationUrl: 'https://a/auth',
            callbackUrl: 'http://localhost:8080/cb',
            clientId: 'id',
            clientSecret: 's',
            placement: 'body',
            scope: 'read',
            pkce: true,
        });
    });

    it('takes PKCE as off when it is disabled or absent', () => {
        expect(authOfOpenCollection({ type: 'oauth2', pkce: { disabled: true } })).toMatchObject({
            pkce: false,
        });
        expect(authOfOpenCollection({ type: 'oauth2' })).toMatchObject({ pkce: false });
    });
});

describe('requestAuthOf', () => {
    it('takes a request that writes no auth for one that asks for none', () => {
        expect(requestAuthOf(undefined)).toEqual({ type: 'none' });
        expect(requestAuthOf(null)).toEqual({ type: 'none' });
    });

    it('keeps the word inherit, and the scheme a request wrote', () => {
        expect(requestAuthOf('inherit')).toEqual({ type: 'inherit' });
        expect(requestAuthOf({ type: 'bearer', token: 't' })).toEqual({
            type: 'bearer',
            token: 't',
        });
    });
});
