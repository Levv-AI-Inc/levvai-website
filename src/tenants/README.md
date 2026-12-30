# Tenant skins

Levv is one product; each company is a skin of it. This folder holds only how a
tenant *looks*. Everything else about a tenant (its words, parts, roles, menus,
rules and data) is configuration on the backend, in `levvai-backend/tenants/<key>/`,
and reaches the browser through `GET /api/tenant/config`.

```
src/tenancy/        general machinery for every tenant: config provider, words
                    (useTerm), the menu, the bell, the skin applier, API helpers
src/tenants/
  index.ts          the registry: skin key from the backend -> skin
  default/skin.ts   Levv's own look
  clt/skin.ts       Community Living Toronto: navy and blue for CLT's people,
                    green for an agency partner, terracotta for a worker (SPL-14)
```

Rules for page code:
- Say the product's words in code and routes (`supplier`, `shift`); show the
  tenant's with `useTerm()` (`term('supplier')` is "Agency partner" for CLT).
- Never branch on a tenant. If a page must differ, make it a setting or a module.
- A page renders what the API returns; who may see what is decided on the server.

The pages that CLT switched on are product pages any tenant can use:
`app/shifts`, `app/supplier`, `app/supplier-records`, `app/worker`,
`app/workers`, `app/admin/{people,modules,policies}`.
