# AWS deployment from Cloud study platform 1.7.1

This branch uses the source of the existing 1.7.1 Site as its baseline. Its production entry point is Next.js standalone on Node.js 22. The production package is prepared independently for an AWS cutover.

## Architecture and deployment inputs

Terraform provisions Singapore networking in two Availability Zones, two NAT gateways, an internal Application Load Balancer, Fargate, PostgreSQL 16 Multi-AZ, RDS Proxy, a private S3 bucket, and Secrets Manager. CloudFront reaches the internal ALB through a VPC origin. ACM and WAF use the us-east-1 provider. The worker is a separate one-shot Fargate task launched every 15 minutes.

Provide an AWS account with permission for these resources, an optional Route 53 public hosted zone and domain (when omitted, CloudFront serves over its default HTTPS domain), an optional confirmed alarm email, and either the account's existing GitHub OIDC provider ARN or `create_github_oidc_provider = true`. Set `github_repository` to the repository that will receive this source. Configure an encrypted S3 Terraform backend with state locking and restricted access. Domain and backend values belong in local configuration or CI variables.

This production topology incurs AWS charges for RDS, NAT gateways, ALB, Fargate, CloudFront, WAF, storage and AI inference. An AWS Academy Learner Lab may restrict these services or stop resources between sessions. Review the Terraform plan and authorize the ongoing cost before applying it.

## First deployment

1. Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm test:aws`, and `pnpm build:aws` on Node.js 22. Docker builds the same standalone output. The build downloads the public AWS RDS trust bundle. Use `terraform -chdir=infra init -backend-config=...` and an approved variables file to initialize the remote backend.
2. Review `terraform -chdir=infra plan`. The default `bootstrap=true` keeps the application at zero tasks and the schedule disabled while the database and secrets are prepared. Apply the reviewed plan. This step begins AWS resource charges.
3. Build and push an initial immutable image tag into the ECR repository from Terraform's outputs. Set `image_tag` to that tag and apply the task definitions. Retain that tag in subsequent Terraform configuration so infrastructure updates use a deployed image.
4. Run the `bootstrap_task` from Terraform's outputs once with `awsvpc` networking, the `app_subnets`, `app_security_group`, and public IP disabled. Wait for exit code zero. The dedicated bootstrap role reads the RDS-managed administrative secret, creates pgvector and a restricted `study_app` database identity, and stores the application connection URL and proxy credentials in Secrets Manager. That role is separate from application and scheduled-worker roles. After `bootstrap_task` finishes, set `attach_app_db_secret = true` and apply Terraform so RDS Proxy attaches the populated `database-credentials` secret.
5. Populate every runtime secret ARN returned by Terraform. `BACKUP_ENCRYPTION_KEY` is base64 for 32 cryptographically random bytes. `MCP_SIGNING_KEY` needs at least 32 random characters. Store a valid VAPID private JWK when Web Push is enabled. Optional service tokens can contain a nonempty disabled placeholder while their corresponding provider URLs and feature flags are unset. No secret value is passed through Terraform state or committed files.
6. The proxy can take time to pick up the new credentials. Run `scripts/migrate-postgres.mjs` as an application task after it accepts the application identity. The Drizzle migration runner obtains a database advisory lock, checks applied hashes, then applies the PostgreSQL journal. Run `scripts/backfill-embeddings.mjs` after enabling an AI model. The deployment workflow performs both tasks before switching the service image.
7. For a demo, run `scripts/seed-aws.mjs` in a controlled one-shot task with `SEED_DEMO=true`, three email addresses, and three passwords injected from Secrets Manager. See `.env.production.example` for their names. It creates administrator, instructor and learner identities, three courses and an operations-only administrative member. It preserves existing accounts and passwords. For an existing database, run `scripts/provision-operations.mjs` to create the operations-only administrative member without a password account. The deployment workflow runs this after migrations. Reserve the platform owner for the actual administrator.
8. Set `bootstrap=false` and apply the reviewed plan. Confirm the service has two healthy tasks and the schedule is enabled. If bootstrapping left the service at zero, use `aws ecs update-service --cluster CLUSTER --service SERVICE --desired-count 2` once. CPU scaling then manages capacity between two and six tasks.
9. Configure a protected GitHub `production` environment. Set `AWS_DEPLOY_ROLE_ARN`, `ECR_REPOSITORY`, `ECS_CLUSTER`, `ECS_SERVICE`, `ECS_WORKER_FAMILY`, comma-separated `ECS_SUBNETS`, and `ECS_SECURITY_GROUP` from Terraform outputs. The OIDC trust permits only this repository's production environment. Review and merge this branch before enabling production workflow runs.

Database bootstrap and initial seeding are explicit operator actions. Routine deployments use the restricted application identity. If the database is imported, preserve its existing owner setting and use that account for administration.

## Existing D1 data and R2 files

Before cutover, freeze writes and retain an encrypted backup plus its key. Export the existing database through the authorized source environment. If the export is SQL, load it into an empty local SQLite file with the SQLite CLI before importing. Run `scripts/import-sqlite.ts PATH` with `CONFIRM_DATA_IMPORT=EMPTY_POSTGRES` against a migrated, empty PostgreSQL database. It imports each source table in one transaction, defers foreign keys, preserves identifiers, JSON text and ISO timestamps, and clears old sessions, email links and device registrations. Compare source and target row counts before switching the domain. ChatGPT-only members must add a password in their existing Profile before cutover or be provisioned through a reviewed identity migration. The AWS server does not trust client-supplied platform identity headers. Users sign in with their password and opt into Web Push on the new origin.

Copy existing object bytes to S3 while preserving `materials/`, `community/`, and `backups/` keys. Object-copy credentials and the existing backup encryption key are required for this step. Verify object counts, sizes and checksums, then test a private download and an encrypted restore. The importer does not fetch source account credentials or move live production data by itself.

## Storage behavior

The browser requests an authenticated upload intent, sends the file directly to a five-minute presigned S3 PUT, then confirms the intent. S3 verifies SHA-256. Finalization checks size, MIME, an eight-byte file signature and current authorization. A conditional server-side copy makes the final object immutable with respect to the still-valid staging URL. Community attachments retain PENDING quarantine and existing review requirements.

Authorized downloads redirect to five-minute presigned GET URLs. Complete file bodies are not relayed through the web application during upload or download. Internal backup encryption and PDF indexing read bounded object data as background processing. The existing portable encrypted backup API remains available.

Staging objects use `materials/detached/` and expire after seven days. The lifecycle also removes noncurrent staging versions and aborts unfinished multipart uploads after seven days. Existing detached and retired records continue to be cleaned by the maintenance task. The S3 bucket denies plaintext HTTP and public access.

## AI configuration and indexing

Set `AI_PROVIDER` to `bedrock`, `gemini`, or `openai`, and explicitly enable `AI_ENABLED`. Bedrock uses the task role and an allowed chat model or inference profile in `BEDROCK_CHAT_MODEL_ID`. Add only the required model/profile ARNs to `bedrock_model_arns`. IAM authorization replaces an API key for Bedrock. Gemini uses `GEMINI_API_KEY` from Secrets Manager and a configurable chat model. OpenAI-compatible endpoints (such as NVIDIA NIM) use `OPENAI_API_KEY` from Secrets Manager alongside `OPENAI_BASE_URL`, `OPENAI_CHAT_MODEL`, `OPENAI_EMBEDDING_MODEL`, `OPENAI_DISABLE_THINKING`, and `OPENAI_EMBEDDING_INPUT_TYPE`. No provider credential is returned by an API.

Titan Embeddings v2 uses 1,024 dimensions in this implementation. Gemini embeddings request the same output dimension. The model identity is part of every indexed chunk. Update model IDs and reindex when changing providers. Claude 3.5 models and older Gemini embedding IDs must be checked against current provider lifecycle and regional availability before configuration. Model IDs remain explicit deployment inputs.

The first deploy backfills lesson content and READY text-based PDF materials. Subsequent maintenance ticks index changed content. Image OCR is not provided. Semantic retrieval joins the current lesson, exact course, current content hash and READY material state. Reciprocal rank fusion combines semantic matches with the existing keyword fallback and sends at most four chunks. Unsupported sources and invalid citations produce the fixed insufficient-context response. Provider failures and missing configuration preserve extractive search.

All tutor messages count against 20 requests per user per UTC calendar day, including fallback responses. Pending reservations and a per-user PostgreSQL advisory lock prevent concurrent calls from exceeding that cap. Conditional application writes share a compatibility advisory lock so the former D1 count checks, restore leases and overlap guards retain their ordering across tasks. Reads use the bounded pool concurrently. Requests time out after 30 seconds. Quiz generation stores drafts separately from the active bank. A course-owning instructor or administrator must explicitly accept a draft before it enters the bank.

## MCP and operations

MCP tool calls pass through the same account authorization as API requests. Browser requests require a same-origin check. External service calls use a short-lived HMAC bearer token with a subject, explicit tool scopes, expiration within five minutes and a unique single-use identifier. The subject must resolve to an active administrator. The scheduled worker issues only `run_operations` tokens and calls the existing `operationsTick` implementation through `/mcp`.

`analyze_learner_gaps` counts incorrect and unanswered questions from immutable submitted attempt snapshots. It returns accessible lessons with an error rate above 50 percent. `schedule_remedial_session` reuses the existing planning validation, avoids overlapping sessions, and stores a reminder time 15 minutes before next-week study sessions. Web Push requires device opt-in. The 15-minute scheduler cadence and provider delivery can delay a reminder after its stored due time.

Application and worker logs use `/aws/ecs/cloud-study-platform`. Nonzero worker exits, start failures and scheduler dead-letter messages trigger alarms. Confirm the SNS email subscription. Check `/api/health` for liveness and `/api/health?probe=ready` for PostgreSQL plus S3 HeadBucket readiness. ECS uses readiness while ALB uses liveness. Verify that the two tasks serve traffic before accepting a deployment.

For rollback, select a known-good immutable image and update the ECS service to its prior task definition. Migrations are additive. Restore data only through the existing preview/confirmation procedure and a verified encrypted backup. RDS deletion protection and final snapshots are enabled.

## Validation scope

The unchanged 1.7.1 acceptance suite passes 697 API checks on Node.js 22.23.5. The PostgreSQL replay passes 5,708 reads and 3,657 writes on the same runtime. PostgreSQL replay exercises the captured application SQL with pgvector in embedded PostgreSQL. GitHub CI repeats this against PostgreSQL 16 with pgvector. Dedicated tests cover UTC quota concurrency, source isolation, draft approval, hidden-test redaction, scoped token replay and remedial scheduling. The Next.js standalone build and Drizzle schema generation have been checked locally.

This execution environment has no Docker daemon and prevents the Terraform provider from opening its local plugin socket. Docker execution, Terraform provider validation and plan, live RDS/S3 traffic, Bedrock/Gemini calls and the real AWS rollout require the deployment environment. The workflow includes Docker build, Terraform validation and native PostgreSQL tests as deployment gates.

Primary provider references are [CloudFront VPC origins](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html), [Titan Embeddings](https://docs.aws.amazon.com/bedrock/latest/userguide/titan-embedding-models.html), [Bedrock model lifecycle](https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle.html), [Gemini embeddings](https://ai.google.dev/gemini-api/docs/embeddings), and [RDS certificates](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html).
