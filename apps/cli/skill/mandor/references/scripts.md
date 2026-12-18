# Scripts and tests

JavaScript on one moment of a request or a connection. Sandbox: one global object, `mandor`. Full
reference: [SCRIPTS.md](https://github.com/usemandor/mandor/blob/main/SCRIPTS.md).

```json
{ "scripts": { "onResponse": { "source": "mandor.test('is 201', () => { … });" } } }
```

`scripts` is one group: send every moment the item has, or the missing one is lost.

| On         | Moment            | `mandor` also has                                        |
| ---------- | ----------------- | -------------------------------------------------------- |
| Request    | `onBeforeRequest` | `request` (writable), `sendRequest`                      |
| Request    | `onResponse`      | `request` (read only), `response`, `sendRequest`         |
| Connection | `onBeforeConnect` | `request` (writable: url, query, headers), `sendRequest` |
| Connection | `onConnect`       | `socket`, `sendRequest`                                  |
| Connection | `onMessage`       | `message`, `socket`                                      |

Every moment: `mandor.variables`, `mandor.test`, `mandor.expect`, `console`, `atob`, `btoa`,
`URLSearchParams`. One send runs the scripts of its collection, its folders, then its own.

## Test

```js
mandor.test('creates the order', () => {
    const order = mandor.response.json();

    mandor.expect(mandor.response.status).to.equal(201);
    mandor.expect(order).to.have.property('id');
    mandor.expect(order.items).to.have.lengthOf(1);
});
```

- Every `expect` goes inside a `mandor.test`. A throw outside one is `failure: "error"`, not a failed
  test. The function may be `async`.
- One test per promise of the API: status **and** what the body must say. GraphQL: also that `errors`
  is absent, a 200 can carry them.
- Expected value: from the contract or the person, never from the answer you just saw. Neither says:
  test only the status and that the body parses, and tell the person what is left open.
- `mandor.response`: `status`, `time` (ms), `headers.get(name)`, `headers.has(name)`, `text()`,
  `json()`.
- `mandor.expect` is a small part of chai. Checks: `equal` (`===`), `eql` (deep), `include`, `match`,
  `a`, `an`, `property`, `lengthOf`, `above`, `below`, `true`, `false`, `null`, `undefined`, `exist`.
  Words between: `to`, `be`, `been`, `is`, `that`, `and`, `have`, `has`, `with`, `of`, `not`. Nothing
  else: no `should`, no `assert`, no `oneOf`.

## Hand a value on

```js
mandor.variables.set('token', mandor.response.json().access_token);
```

The next requests of the same run use `{{token}}`. `mandor.variables` has `get`, `has`, `set`,
`replaceIn`. Nothing is written to disk.

## Limits that bite

- Not there: `pm`, `bru`, `insomnia`, `require`, `import`, `fetch`, `setTimeout`. A Postman script
  fails with `ReferenceError`: rewrite it to `mandor.*`.
- `await mandor.sendRequest({ url, method, headers, body })`: 10 per run, 10 s each, no redirects, no
  cookies, no secrets.
- A secret is unreadable: `get` gives `undefined`, and `{{secret}}` in a field the script wrote stays
  literal. A script that changes the host makes the whole send go without secrets. So: secrets in the
  headers or auth of the item, host in the environment.
- No HMAC with a secret key, no hash built in.
- 5 s of running time per script; 30 s for all the scripts of one send, waits included.
- `onBeforeRequest` breaks: the request is not sent.
