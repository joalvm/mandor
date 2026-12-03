/** An OpenAPI document of one operation: the collection "Shop" and its request "List orders". */
export const SHOP_OPENAPI = `openapi: 3.0.3
info:
  title: Shop
  version: 1.0.0
paths:
  /orders:
    get:
      summary: List orders
      responses:
        '200':
          description: ok
`;

/** The same document a release later: "List orders" is gone, "Create order" came. */
export const SHOP_OPENAPI_NEXT = `openapi: 3.0.3
info:
  title: Shop
  version: 1.1.0
paths:
  /orders:
    post:
      summary: Create order
      responses:
        '201':
          description: made
`;
