# inventory-svc (Jimag Autos Marketplace)

REST API for car listings and their photos. NestJS 12 on Node 24, PostgreSQL via Prisma 7, photos in S3 behind CloudFront.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/cars` | Filter, sort, paginate (`pageSize` max 100) |
| GET | `/api/cars/:id` | Includes images with CDN URLs |
| POST/PATCH/DELETE | `/api/cars[/:id]` | **403 unless `WRITES_ENABLED=true`** |
| POST | `/api/cars/:id/images/presign` | Presigned POST: JPEG/PNG/WebP/AVIF, 10MB max |
| POST | `/api/cars/:id/images` | Registers an uploaded key (must be under `cars/<id>/` and exist in S3) |
| GET | `/api/healthz`, `/api/readyz` | Liveness, readiness (checks the DB) |
| GET | `/metrics` | Prometheus. Outside `/api`, so the Ingress never exposes it |

Writes stay off in prod until v0.2.0 adds Cognito sign-in and listing ownership.

## Configuration

All runtime env, nothing baked into the image. Required: `DATABASE_URL`.
Optional: `S3_BUCKET`, `PUBLIC_IMAGE_BASE` (the CloudFront URL), `CORS_ORIGINS`,
`WRITES_ENABLED`, `SWAGGER_ENABLED` (dev only, serves `/api/docs`), `S3_ENDPOINT` (LocalStack).

## Running locally

```bash
nvm use            # Node 24, from .nvmrc
npm ci && npx prisma generate
npm test           # Vitest, API contract with the DB stubbed
npm run build && npm run start:dev
```

## Images

One Dockerfile, two targets from the same commit:

- `runtime`: the API. ~263MB, uid 1000, root-owned code, no npm.
- `migrate`: `prisma migrate deploy`, run by a PreSync Job. The Prisma CLI lives only here.

## Pipeline

Trunk-based. `main` is the only long-lived branch; PR titles must be conventional commits.

1. **PR:** lint, typecheck, tests, `npm audit`, build both images, Trivy (blocks on fixable HIGH/CRITICAL).
2. **Merge to main:** same checks, then push `sha-<commit>` to ECR, cosign-sign, attach a CycloneDX SBOM, and auto-merge a GitOps PR that points dev at the new digest.
3. **Release:** release-please keeps a Release PR open. Merging it tags `vX.Y.Z`, adds that tag to the *same* image, and opens a prod GitOps PR. Approving that PR is the production change.

Rollback is reverting the prod GitOps PR. The old image is still in ECR, and tags are immutable.

Repo settings needed: secrets `ECR_PUSH_ROLE_ARN` and `GITOPS_APP_PRIVATE_KEY`, variable `GITOPS_APP_ID`. No AWS keys: CI assumes the role through GitHub OIDC, and the registry address comes from the ECR login, so the account ID isn't stored anywhere.
The GitOps writes use a GitHub App rather than a personal token, so access is scoped to one repo, short-lived, and not tied to a person.

More: [SLOs](doc/slo-inventory-svc.md), [logging](doc/logging-inventory-svc.md), [runbook](doc/runbook-inventory-svc.md).
