# Deploy on AWS

The production image runs Next.js standalone on Node.js 22.

## Architecture and deployment inputs

Terraform provisions networking in two Availability Zones (default `ap-southeast-1`, configurable via `aws_region`), two NAT gateways, an internal Application Load Balancer, Fargate, PostgreSQL 16 Multi-AZ, RDS Proxy, a private S3 bucket, and Secrets Manager. By default (`edge_mode = "cloudfront"`), CloudFront reaches the internal ALB through a VPC origin with ACM and WAF in `us-east-1`. Set `edge_mode = "apigw"` to expose an API Gateway HTTP API + VPC Link HTTPS endpoint in front of the internal ALB when CloudFront distribution creation is not yet verified on the AWS account. The worker is a separate one-shot Fargate task launched every 15 minutes.

Provide an AWS account with permission for these resources, an optional Route 53 public hosted zone and domain (when omitted, CloudFront serves over its default HTTPS domain), an optional confirmed alarm email, and either the account's existing GitHub OIDC provider ARN or `create_github_oidc_provider = true`. Set `github_repository` to the repository segment of the GitHub OIDC subject. For immutable subjects, use `OWNER@OWNER_ID/REPO@REPO_ID`. For legacy subjects, use `OWNER/REPO`. Configure an encrypted S3 Terraform backend with state locking and restricted access. Domain and backend values belong in local configuration or CI variables.

This production topology incurs AWS charges for RDS, NAT gateways, ALB, Fargate, CloudFront, WAF, storage and AI inference. An AWS Academy Learner Lab may restrict these services or stop resources between sessions. Review the Terraform plan and authorize the ongoing cost before applying it.

## First deployment

1. Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm test:aws`, and `pnpm build:aws` on Node.js 22. Docker builds the same standalone output. The build downloads the public AWS RDS trust bundle. Use `terraform -chdir=infra init -backend-config=...` and an approved variables file to initialize the remote backend.
2. Review `terraform -chdir=infra plan`. The default `bootstrap=true` keeps the application at zero tasks and the schedule disabled while the database and secrets are prepared. Apply the reviewed plan. This step begins AWS resource charges.
3. Build and push an initial immutable image tag into the ECR repository from Terraform's outputs. Set `image_tag` to that tag and apply the task definitions. Retain that tag in subsequent Terraform configuration so infrastructure updates use a deployed image.
4. Run the `bootstrap_task` from Terraform's outputs once with `awsvpc` networking, the `app_subnets`, `app_security_group`, and public IP disabled. Wait for exit code zero. The dedicated bootstrap role reads the RDS-managed administrative secret, creates pgvector and a restricted `study_app` database identity, and stores the application connection URL and proxy credentials in Secrets Manager. That role is separate from application and scheduled-worker roles. After `bootstrap_task` finishes, set `attach_app_db_secret = true` and apply Terraform so RDS Proxy attaches the populated `database-credentials` secret.
5. Populate every runtime secret ARN returned by Terraform. `BACKUP_ENCRYPTION_KEY` is base64 for 32 cryptographically random bytes. `MCP_SIGNING_KEY` needs at least 32 random characters. Store a valid VAPID private JWK when Web Push is enabled. Optional service tokens can contain a nonempty disabled placeholder while their corresponding provider URLs and feature flags are unset. No secret value is passed through Terraform state or committed files.
6. The proxy can take time to pick up the new credentials. Run `scripts/migrate-postgres.mjs` as an application task after it accepts the application identity. The Drizzle migration runner obtains a database advisory lock, checks applied hashes, then applies the PostgreSQL journal. Run `scripts/backfill-embeddings.mjs` after enabling an AI model. The deployment workflow performs both tasks before switching the service image.
7. For a new database, run `node scripts/provision-owner.mjs` in a one-shot application task with `OWNER_EMAIL`, `OWNER_NAME`, and `OWNER_PASSWORD` supplied through Secrets Manager. Run `node scripts/publish-curriculum.mjs` as a separate task if the site should carry the introductory curriculum.
8. Set `bootstrap=false` and apply the reviewed plan. Confirm the service has two healthy tasks and the schedule is enabled. If bootstrapping left the service at zero, use `aws ecs update-service --cluster CLUSTER --service SERVICE --desired-count 2` once. CPU scaling then manages capacity between two and six tasks.
9. Configure a protected GitHub `production` environment. Restrict deployments to `main`. Set `AWS_REGION`, `APP_URL`, `AWS_DEPLOY_ROLE_ARN`, `ECR_REPOSITORY`, `ECS_CLUSTER`, `ECS_SERVICE`, `ECS_WORKER_FAMILY`, comma-separated `ECS_SUBNETS`, and `ECS_SECURITY_GROUP` from Terraform outputs. The OIDC trust permits only the repository’s production environment. The deployment provisions the operations identity, completes embedding backfill and checks the deployed ECS revision and `GET /api/health?probe=ready`.

Database bootstrap and initial seeding are explicit operator actions. Routine deployments use the restricted application identity. If the database is imported, preserve its existing owner setting and use that account for administration.

## Custom domain and passkeys

For CloudFront with external DNS, request a public ACM certificate in `us-east-1` and publish its validation CNAME. Set `domain_name` and `cloudfront_certificate_arn` after issuance. After the distribution deploys the alias, point the hostname at the `cloudfront_domain` output. Update the production `APP_URL` and deploy the task definition with the same origin. Confirm HTTPS and sign-in on the canonical hostname before retiring an existing edge.

For API Gateway, request a public ACM certificate in `aws_region` for your hostname. Publish the certificate validation CNAME at your DNS provider and keep it for renewal. After ACM reports `ISSUED`, set `domain_name` and `api_gateway_certificate_arn` in Terraform. Set `zone_id` only if Route 53 manages the public zone. For an external DNS provider, point the hostname at the `api_gateway_dns_target` output. On Cloudflare, use a DNS-only CNAME for the initial cutover.

The custom hostname becomes `APP_ORIGIN` for same-origin requests and signed upload CORS. Deploy the new Terraform app task definition, then verify the site using the custom hostname and set the GitHub `APP_URL` variable to match. Set `passkeys_enabled = true` once the canonical HTTPS hostname is ready. Each passkey is scoped to its hostname. To add one, sign in with your password and open your profile.

## Existing D1 data and R2 files

Before cutover, freeze writes and retain an encrypted backup plus its key. Export the existing database through the authorized source environment. If the export is SQL, load it into an empty local SQLite file with the SQLite CLI before importing. Run `scripts/import-sqlite.ts PATH` with `CONFIRM_DATA_IMPORT=EMPTY_POSTGRES` against a migrated, empty PostgreSQL database. It imports each source table in one transaction, defers foreign keys, preserves identifiers, JSON text and ISO timestamps, and clears old sessions, email links and device registrations. Compare source and target row counts before switching the domain. Preserve member IDs during migration. Provision credentials for members who lack a password account through your account recovery process. Users sign in with their email and password and opt into Web Push on the new origin.

Copy existing object bytes to S3 while preserving `materials/`, `community/`, and `backups/` keys. Object-copy credentials and the existing backup encryption key are required for this step. Verify object counts, sizes and checksums, then test a private download and an encrypted restore. The importer does not fetch source account credentials or move live production data by itself.

## Storage behavior

The browser requests an authenticated upload intent, sends the file directly to a five-minute presigned S3 PUT, then confirms the intent. S3 verifies SHA-256. Finalization checks size, MIME, an eight-byte file signature and current authorization. A conditional server-side copy makes the final object immutable with respect to the still-valid staging URL. Community attachments retain PENDING quarantine and existing review requirements.

Authorized downloads redirect to five-minute presigned GET URLs. Complete file bodies are not relayed through the web application during upload or download. Internal backup encryption and PDF indexing read bounded object data as background processing. The existing portable encrypted backup API remains available.

Staging objects use `materials/detached/` and expire after seven days. The lifecycle also removes noncurrent staging versions and aborts unfinished multipart uploads after seven days. Existing detached and retired records continue to be cleaned by the maintenance task. The S3 bucket denies plaintext HTTP and public access.

## AI configuration and indexing

Set `AI_PROVIDER` to `bedrock`, `gemini`, or `openai`, and explicitly enable `AI_ENABLED`. Bedrock uses the task role and an allowed chat model or inference profile in `BEDROCK_CHAT_MODEL_ID`. Add only the required model/profile ARNs to `bedrock_model_arns`. IAM authorization replaces an API key for Bedrock. Gemini uses `GEMINI_API_KEY` from Secrets Manager and a configurable chat model. OpenAI-compatible endpoints (such as NVIDIA NIM) use `OPENAI_API_KEY` from Secrets Manager alongside `OPENAI_BASE_URL`, `OPENAI_CHAT_MODEL`, `OPENAI_EMBEDDING_MODEL`, `OPENAI_DISABLE_THINKING`, and `OPENAI_EMBEDDING_INPUT_TYPE`. No provider credential is returned by an API.

Titan Embeddings v2 uses 1,024 dimensions in this implementation. Gemini embeddings request the same output dimension. The model identity is part of every indexed chunk. Update model IDs and reindex when changing providers. Claude 3.5 models and older Gemini embedding IDs must be checked against current provider lifecycle and regional availability before configuration. Model IDs remain explicit deployment inputs.

The first deploy backfills published, visible lesson content and READY text-based PDF materials for those courses. Subsequent maintenance ticks index changed content. Course indexing uses selectable PDF text. Private attachments use Tesseract OCR for PNG, JPEG, WebP and the first four pages of scanned PDFs. Private Office attachments use MarkItDown for DOCX, XLSX and PPTX. Semantic retrieval joins the current lesson, exact course, current content hash and READY material state. Reciprocal rank fusion combines semantic matches with the existing keyword fallback and sends at most four chunks. The tutor labels model-generated replies and checks each citation against its source text. When a provider is unavailable or its citations do not validate, the tutor shows matching excerpts when available. Learners can attach up to five private attachments per conversation, at most 2 MB each. The reader processes the first 25 pages of text PDFs and supports TXT and Markdown. Text and matching excerpts are stored with the conversation and included in encrypted backups. A deletion also removes turns that received the deleted document as context. Managed restores in the same database honor recorded deletions. Encrypted archived exports and database snapshots remain subject to their own retention policies.

All tutor messages count against 20 requests per user per UTC calendar day, including fallback responses. Durable request reservations and a per-user PostgreSQL advisory lock keep the limit in effect after learners delete a conversation. Conditional application writes share a compatibility advisory lock so the former D1 count checks, restore leases and overlap guards retain their ordering across tasks. Reads use the bounded pool concurrently. The tutor budgets up to 26 seconds for retrieval and generation. Quiz generation stores drafts separately from the active bank. A course-owning instructor or administrator must explicitly accept a draft before it enters the bank.

## Transactional email

Create an SES domain identity in the application's AWS region. Publish the three Easy DKIM CNAME records through the domain's authoritative DNS provider. Request transactional production access once the identity is verified. Set an account-level suppression policy for bounces and complaints and monitor sender reputation. Use the SES mailbox simulator for delivery and bounce checks and verify inbox delivery at an address you control.

Set `ses_sender` to the sender address after approval. Terraform grants the application task role `ses:SendEmail` for the verified domain and limits the From address to that sender. The app uses email for verification, password recovery and single-use sign-in links. Sign-in links require an approved, email-verified learner account. [SES identity setup](https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html), [SES production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html).

## Web Push, lab and attachment scanning

- Set `vapid_subject` to the operator's HTTPS or mailto contact and provide the matching `VAPID_PRIVATE_JWK` in Secrets Manager. Keep the private key stable across deployments because existing browser subscriptions are bound to its public key.
- Set `judge0_url` to the dedicated HTTPS runner base URL. Supply `JUDGE0_TOKEN` if the runner requires it. Verify a Python submission with networking disabled before using the runner with learners.
- Set `av_scan_url` to the scanner's HTTPS endpoint and supply `AV_SCAN_TOKEN` if it requires one. Pending community files remain in quarantine until a scan or manual review clears them.

After applying the Terraform task definition, run the production deployment to roll ECS onto the updated configuration. Check a browser subscription, lab submission, or attachment review for each integration you enabled. See [operation and provider contracts](OPERATIONS.md).

## Private administration

Provide an existing VPN that routes to the application VPC and its security group or routed client CIDRs. The VPN's DNS resolver must resolve the private hosted zone. Alternatively, set `admin_vpn` with a regional ACM VPN server certificate ARN and a nonoverlapping client CIDR. Terraform provisions AWS Client VPN with certificate authentication, split tunneling, private DNS and associations in both application subnets. Issue VPN clients from the VPN server's CA. [AWS Client VPN mutual authentication](https://docs.aws.amazon.com/vpn/latest/clientvpn-admin/mutual.html)

Provide a private administration hostname, an ACM server certificate for it in the application's region, and a versioned PEM bundle for ALB client certificate verification under `pki/` in the application's S3 bucket. Use a separate CA for the ALB client certificates. Supply a versioned PEM revocation list as `admin_access.crl` and update it after revoking client certificates.

Set `admin_access` with the private DNS, certificate, S3 and security group values. The internal load balancer admits HTTPS only from the specified VPN sources. Its HTTPS listener verifies client certificates and serves a dedicated Fargate service. Set the GitHub production variable `ECS_ADMIN_SERVICE` to the Terraform `admin_service` output. From the VPN, verify certificate denial without a valid client certificate and sign in with an active administrator account using a valid one. Confirm learners cannot enter, then set `require_private_admin = true` and deploy. Verify the public origin rejects administrator credentials and the admin API while the private origin still works. Administrator sessions are scoped to the private service and expire after one hour. [ALB mutual TLS](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/mutual-authentication.html).

Until private access is required, existing administrator accounts can use `/admin` on the learner origin. The server checks the session and administrator role before rendering the page. Requiring private access closes that route and the administrative API to public sessions.

To provision an administrator while an owner already exists, run the one-shot owner provisioning task with `OWNER_MODE=stage`. Verify the new administrator's access through the VPN and mTLS before changing the owner or retiring existing credentials.

The learner wallet accepts one pending simulated top-up at a time. Approval credits the ledger once and records the deciding administrator. The workflow does not collect payment.

## MCP and operations

MCP tool calls pass through the same account authorization as API requests. Browser requests require a same-origin check. External service calls use a short-lived HMAC bearer token with a subject, explicit tool scopes, expiration within five minutes and a unique single-use identifier. The subject must resolve to an active administrator. The scheduled worker issues only `run_operations` tokens and calls the existing `operationsTick` implementation through `/mcp`.

`analyze_learner_gaps` counts incorrect and unanswered questions from immutable submitted attempt snapshots. It returns accessible lessons with an error rate above 50 percent. `schedule_remedial_session` reuses the existing planning validation, avoids overlapping sessions, and stores a reminder time 15 minutes before next-week study sessions. Web Push requires device opt-in. The 15-minute scheduler cadence and provider delivery can delay a reminder after its stored due time.

Application and worker logs use `/aws/ecs/cloud-study-platform`. Nonzero worker exits, start failures and scheduler dead-letter messages trigger alarms. Confirm the SNS email subscription. Check `/api/health` for liveness and `/api/health?probe=ready` for PostgreSQL plus S3 HeadBucket readiness. ECS uses readiness while ALB uses liveness. Verify that the two tasks serve traffic before accepting a deployment.

For rollback, select a known-good immutable image and update the ECS service to its prior task definition. Migrations are additive. Restore data only through the existing preview/confirmation procedure and a verified encrypted backup. RDS deletion protection and final snapshots are enabled.

## Verification

Run the API acceptance suite with `pnpm test`. The PostgreSQL replay captures real queries from that suite with `SQL_CAPTURE_FILE=... node tests/capture-sql.mjs`. Then run `pnpm test:aws` with the same capture path and a disposable PostgreSQL 16 database URL in `TEST_DATABASE_URL`. **The replay resets the test database schema.** GitHub Actions also builds the standalone app and validates Terraform before deployment.

Primary provider references are [CloudFront VPC origins](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html), [Titan Embeddings](https://docs.aws.amazon.com/bedrock/latest/userguide/titan-embedding-models.html), [Bedrock model lifecycle](https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle.html), [Gemini embeddings](https://ai.google.dev/gemini-api/docs/embeddings), and [RDS certificates](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html).
