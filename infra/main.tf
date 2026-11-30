terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  # Configure an encrypted, access-controlled remote backend with -backend-config.
  backend "s3" {}
}
provider "aws" { region = var.aws_region }
provider "aws" {
  alias  = "edge"
  region = "us-east-1"
}
variable "name" { default = "cloud-study-platform" }
variable "aws_region" {
  type    = string
  default = "ap-southeast-1"
}
variable "domain_name" {
  type    = string
  default = ""
}
variable "zone_id" {
  type    = string
  default = ""
}
variable "edge_mode" {
  type    = string
  default = "cloudfront"
  validation {
    condition     = contains(["cloudfront", "apigw"], var.edge_mode)
    error_message = "Edge mode must be cloudfront or apigw."
  }
}
variable "image_tag" { default = "bootstrap" }
variable "passkeys_enabled" {
  type    = bool
  default = false
}
variable "api_gateway_certificate_arn" {
  type        = string
  default     = ""
  description = "Validated ACM certificate in the API Gateway region."
}
variable "cloudfront_certificate_arn" {
  type        = string
  default     = ""
  description = "Issued ACM certificate in us-east-1 for the CloudFront hostname."
  validation {
    condition     = var.cloudfront_certificate_arn == "" || can(regex("^arn:[^:]+:acm:us-east-1:[0-9]{12}:certificate/.+$", var.cloudfront_certificate_arn))
    error_message = "CloudFront requires an ACM certificate ARN in us-east-1."
  }
}
variable "github_repository" {
  type        = string
  description = "Repository segment of the GitHub OIDC subject, including owner and repository IDs when the immutable format is enabled."
}
variable "bedrock_model_arns" {
  type    = list(string)
  default = []
}
variable "alarm_email" {
  type    = string
  default = ""
}
variable "bootstrap" {
  type    = bool
  default = true
}
variable "attach_app_db_secret" {
  type    = bool
  default = false
}
variable "enable_deletion_protection" {
  type    = bool
  default = true
}
variable "secret_recovery_window_days" {
  type    = number
  default = 30
}
variable "force_destroy_bucket" {
  type    = bool
  default = false
}
data "aws_availability_zones" "available" { state = "available" }
data "aws_caller_identity" "current" {}
locals {
  azs                            = slice(data.aws_availability_zones.available.names, 0, 2)
  use_cloudfront                 = var.edge_mode == "cloudfront"
  cloudfront_route53             = local.use_cloudfront && var.domain_name != "" && var.zone_id != ""
  cloudfront_managed_certificate = local.cloudfront_route53 && var.cloudfront_certificate_arn == ""
  has_custom_domain              = local.use_cloudfront && var.domain_name != "" && (local.cloudfront_route53 || var.cloudfront_certificate_arn != "")
  api_custom_domain              = !local.use_cloudfront && var.domain_name != "" && var.api_gateway_certificate_arn != ""
  effective_origin               = local.has_custom_domain || local.api_custom_domain ? "https://${var.domain_name}" : (local.use_cloudfront ? "https://${aws_cloudfront_distribution.app[0].domain_name}" : aws_apigatewayv2_api.app[0].api_endpoint)
  secrets                        = toset(["DATABASE_URL", "BACKUP_ENCRYPTION_KEY", "VAPID_PRIVATE_JWK", "MCP_SIGNING_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "JUDGE0_TOKEN", "EMAIL_GATEWAY_TOKEN", "AV_SCAN_TOKEN"])
}
resource "aws_vpc" "main" {
  cidr_block           = "10.40.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true
  tags                 = { Name = var.name }
}
resource "aws_internet_gateway" "main" { vpc_id = aws_vpc.main.id }
resource "aws_subnet" "public" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet("10.40.0.0/16", 8, count.index)
  availability_zone = local.azs[count.index]
}
resource "aws_subnet" "app" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet("10.40.0.0/16", 8, count.index + 10)
  availability_zone = local.azs[count.index]
}
resource "aws_subnet" "data" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet("10.40.0.0/16", 8, count.index + 20)
  availability_zone = local.azs[count.index]
}
resource "aws_eip" "nat" {
  count  = 2
  domain = "vpc"
}
resource "aws_nat_gateway" "main" {
  count         = 2
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id
  depends_on    = [aws_internet_gateway.main]
}
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}
resource "aws_route_table" "app" {
  count  = 2
  vpc_id = aws_vpc.main.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.main[count.index].id
  }
}
resource "aws_route_table" "data" { vpc_id = aws_vpc.main.id }
resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}
resource "aws_route_table_association" "app" {
  count          = 2
  subnet_id      = aws_subnet.app[count.index].id
  route_table_id = aws_route_table.app[count.index].id
}
resource "aws_route_table_association" "data" {
  count          = 2
  subnet_id      = aws_subnet.data[count.index].id
  route_table_id = aws_route_table.data.id
}
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.aws_region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = aws_route_table.app[*].id
}
resource "aws_security_group" "alb" {
  name   = "${var.name}-alb"
  vpc_id = aws_vpc.main.id
}
resource "aws_security_group" "app" {
  name   = "${var.name}-app"
  vpc_id = aws_vpc.main.id
}
resource "aws_security_group" "proxy" {
  name   = "${var.name}-proxy"
  vpc_id = aws_vpc.main.id
}
resource "aws_security_group" "db" {
  name   = "${var.name}-db"
  vpc_id = aws_vpc.main.id
}
data "aws_ec2_managed_prefix_list" "cloudfront" { name = "com.amazonaws.global.cloudfront.origin-facing" }
resource "aws_vpc_security_group_ingress_rule" "cloudfront" {
  count             = local.use_cloudfront ? 1 : 0
  security_group_id = aws_security_group.alb.id
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}
resource "aws_vpc_security_group_egress_rule" "alb_app" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 3000
  to_port                      = 3000
}
resource "aws_vpc_security_group_ingress_rule" "app_alb" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 3000
  to_port                      = 3000
}
resource "aws_vpc_security_group_egress_rule" "app_proxy" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.proxy.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
resource "aws_vpc_security_group_ingress_rule" "proxy_app" {
  security_group_id            = aws_security_group.proxy.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
resource "aws_vpc_security_group_egress_rule" "proxy_db" {
  security_group_id            = aws_security_group.proxy.id
  referenced_security_group_id = aws_security_group.db.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
resource "aws_vpc_security_group_ingress_rule" "db_proxy" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.proxy.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
resource "aws_vpc_security_group_egress_rule" "app_https" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}
resource "aws_vpc_security_group_egress_rule" "worker_alb" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}
resource "aws_vpc_security_group_ingress_rule" "alb_worker" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}
resource "aws_secretsmanager_secret" "runtime" {
  for_each                = local.secrets
  name                    = "${var.name}/${each.value}"
  recovery_window_in_days = var.secret_recovery_window_days
}
resource "aws_secretsmanager_secret" "database_credentials" {
  name                    = "${var.name}/database-credentials"
  recovery_window_in_days = var.secret_recovery_window_days
}
resource "aws_db_subnet_group" "main" { subnet_ids = aws_subnet.data[*].id }
resource "aws_db_instance" "main" {
  identifier                      = var.name
  engine                          = "postgres"
  engine_version                  = "16"
  instance_class                  = "db.t4g.medium"
  allocated_storage               = 30
  max_allocated_storage           = 100
  storage_type                    = "gp3"
  storage_encrypted               = true
  db_name                         = "cloudstudy"
  username                        = "study_admin"
  manage_master_user_password     = true
  multi_az                        = true
  publicly_accessible             = false
  db_subnet_group_name            = aws_db_subnet_group.main.name
  vpc_security_group_ids          = [aws_security_group.db.id]
  backup_retention_period         = 14
  deletion_protection             = var.enable_deletion_protection
  skip_final_snapshot             = !var.enable_deletion_protection
  final_snapshot_identifier       = var.enable_deletion_protection ? "${var.name}-final" : null
  auto_minor_version_upgrade      = true
  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]
}
resource "aws_iam_role" "proxy" {
  name               = "${var.name}-proxy"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "rds.amazonaws.com" }, Action = "sts:AssumeRole" }] })
}
resource "aws_iam_role_policy" "proxy" {
  role   = aws_iam_role.proxy.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Action = "secretsmanager:GetSecretValue", Resource = [aws_secretsmanager_secret.database_credentials.arn, aws_db_instance.main.master_user_secret[0].secret_arn] }] })
}
resource "aws_db_proxy" "main" {
  name                   = var.name
  engine_family          = "POSTGRESQL"
  require_tls            = true
  role_arn               = aws_iam_role.proxy.arn
  vpc_subnet_ids         = aws_subnet.app[*].id
  vpc_security_group_ids = [aws_security_group.proxy.id]
  auth {
    auth_scheme = "SECRETS"
    secret_arn  = aws_db_instance.main.master_user_secret[0].secret_arn
    iam_auth    = "DISABLED"
  }
  dynamic "auth" {
    for_each = var.attach_app_db_secret ? [1] : []
    content {
      auth_scheme = "SECRETS"
      secret_arn  = aws_secretsmanager_secret.database_credentials.arn
      iam_auth    = "DISABLED"
    }
  }
}
resource "aws_db_proxy_default_target_group" "main" {
  db_proxy_name = aws_db_proxy.main.name
  connection_pool_config {
    max_connections_percent      = 70
    max_idle_connections_percent = 25
    connection_borrow_timeout    = 30
  }
}
resource "aws_db_proxy_target" "main" {
  db_proxy_name          = aws_db_proxy.main.name
  target_group_name      = aws_db_proxy_default_target_group.main.name
  db_instance_identifier = aws_db_instance.main.identifier
}
resource "aws_s3_bucket" "files" {
  bucket        = "${var.name}-${data.aws_caller_identity.current.account_id}"
  force_destroy = var.force_destroy_bucket
}
resource "aws_s3_bucket_public_access_block" "files" {
  bucket                  = aws_s3_bucket.files.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_server_side_encryption_configuration" "files" {
  bucket = aws_s3_bucket.files.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}
resource "aws_s3_bucket_versioning" "files" {
  bucket = aws_s3_bucket.files.id
  versioning_configuration { status = "Enabled" }
}
resource "aws_s3_bucket_policy" "files" {
  bucket = aws_s3_bucket.files.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [{ Sid = "DenyInsecureTransport", Effect = "Deny", Principal = "*", Action = "s3:*", Resource = [aws_s3_bucket.files.arn, "${aws_s3_bucket.files.arn}/*"], Condition = { Bool = { "aws:SecureTransport" = "false" } } }] })
}
resource "aws_s3_bucket_cors_configuration" "files" {
  bucket = aws_s3_bucket.files.id
  cors_rule {
    allowed_methods = ["PUT", "GET", "HEAD"]
    allowed_origins = [local.effective_origin]
    allowed_headers = ["content-type", "content-length", "x-amz-checksum-sha256", "x-amz-meta-*"]
    expose_headers  = ["ETag"]
    max_age_seconds = 300
  }
}
resource "aws_s3_bucket_lifecycle_configuration" "files" {
  bucket = aws_s3_bucket.files.id
  rule {
    id     = "detached-seven-days"
    status = "Enabled"
    filter { prefix = "materials/detached/" }
    expiration { days = 7 }
    noncurrent_version_expiration { noncurrent_days = 7 }
  }
  rule {
    id     = "abort-incomplete-multipart"
    status = "Enabled"
    filter { prefix = "" }
    abort_incomplete_multipart_upload { days_after_initiation = 7 }
  }
}
resource "aws_ecr_repository" "app" {
  name                 = var.name
  image_tag_mutability = "IMMUTABLE"
  force_delete         = var.force_destroy_bucket
  image_scanning_configuration { scan_on_push = true }
}
resource "aws_cloudwatch_log_group" "app" {
  name              = "/aws/ecs/${var.name}"
  retention_in_days = 30
}
resource "aws_iam_role" "execution" {
  name               = "${var.name}-execution"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "ecs-tasks.amazonaws.com" }, Action = "sts:AssumeRole" }] })
}
resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "secrets" {
  role   = aws_iam_role.execution.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Action = "secretsmanager:GetSecretValue", Resource = [for secret in aws_secretsmanager_secret.runtime : secret.arn] }] })
}
resource "aws_iam_role" "task" {
  name               = "${var.name}-task"
  assume_role_policy = aws_iam_role.execution.assume_role_policy
}
resource "aws_iam_role_policy" "task" {
  role = aws_iam_role.task.id
  policy = jsonencode({ Version = "2012-10-17", Statement = concat([
    { Effect = "Allow", Action = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], Resource = ["${aws_s3_bucket.files.arn}/materials/*", "${aws_s3_bucket.files.arn}/community/*", "${aws_s3_bucket.files.arn}/backups/*"] },
    { Effect = "Allow", Action = ["s3:ListBucket"], Resource = aws_s3_bucket.files.arn }
  ], length(var.bedrock_model_arns) == 0 ? [] : [{ Effect = "Allow", Action = ["bedrock:InvokeModel"], Resource = var.bedrock_model_arns }]) })
}
resource "aws_ecs_cluster" "main" {
  name = var.name
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}
resource "aws_lb" "app" {
  name                       = var.name
  internal                   = true
  load_balancer_type         = "application"
  subnets                    = aws_subnet.app[*].id
  security_groups            = [aws_security_group.alb.id]
  idle_timeout               = 600
  drop_invalid_header_fields = true
}
resource "aws_lb_target_group" "app" {
  name                 = var.name
  port                 = 3000
  protocol             = "HTTP"
  vpc_id               = aws_vpc.main.id
  target_type          = "ip"
  deregistration_delay = 30
  health_check {
    path                = "/api/health"
    matcher             = "200"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
  }
}
resource "aws_lb_listener" "app" {
  load_balancer_arn = aws_lb.app.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app.arn
  }
}
locals {
  environment = [
    { name = "APP_RUNTIME", value = "aws" }, { name = "NODE_ENV", value = "production" },
    { name = "AWS_REGION", value = var.aws_region }, { name = "APP_ORIGIN", value = local.effective_origin },
    { name = "PASSKEYS_ENABLED", value = tostring(var.passkeys_enabled && (local.api_custom_domain || local.has_custom_domain)) },
    { name = "S3_BUCKET", value = aws_s3_bucket.files.id }, { name = "DATABASE_POOL_MAX", value = "5" },
    { name = "DATABASE_CA_FILE", value = "/app/certs/rds-global-bundle.pem" },
    { name = "AI_PROVIDER", value = var.ai_provider }, { name = "AI_ENABLED", value = tostring(var.ai_enabled) },
    { name = "BEDROCK_CHAT_MODEL_ID", value = var.bedrock_chat_model_id },
    { name = "OPENAI_BASE_URL", value = var.openai_base_url },
    { name = "OPENAI_CHAT_MODEL", value = var.openai_chat_model },
    { name = "OPENAI_EMBEDDING_MODEL", value = var.openai_embedding_model },
    { name = "OPENAI_DISABLE_THINKING", value = tostring(var.openai_disable_thinking) },
    { name = "OPENAI_EMBEDDING_INPUT_TYPE", value = tostring(var.openai_embedding_input_type) }
  ]
  http_environment = concat(local.environment, [
    { name = "AUTH_CLIENT_IP_HEADER", value = local.use_cloudfront ? "cloudfront-viewer-address" : "x-mo-hoc-client-ip" },
    ], var.require_private_admin ? [{ name = "ADMIN_SURFACE", value = "public" }] : [], var.ses_sender == "" ? [] : [
    { name = "EMAIL_PROVIDER", value = "ses" },
    { name = "EMAIL_FROM", value = var.ses_sender },
  ], local.http_integrations)
  ecs_secrets = [for key, secret in aws_secretsmanager_secret.runtime : { name = key, valueFrom = secret.arn }]
}
resource "aws_ecs_task_definition" "app" {
  family                   = var.name
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "512"
  memory                   = "2048"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn
  container_definitions    = jsonencode([local.app_container])
}
locals {
  app_container = { name = "app", image = "${aws_ecr_repository.app.repository_url}:${var.image_tag}", essential = true,
    portMappings     = [{ containerPort = 3000 }], environment = local.http_environment, secrets = local.ecs_secrets,
    user             = "1001", readonlyRootFilesystem = false,
    healthCheck      = { command = ["CMD-SHELL", "wget -q -O /dev/null 'http://127.0.0.1:3000/api/health?probe=ready' || exit 1"], interval = 30, timeout = 5, retries = 3, startPeriod = 60 },
    logConfiguration = { logDriver = "awslogs", options = { "awslogs-group" = aws_cloudwatch_log_group.app.name, "awslogs-region" = var.aws_region, "awslogs-stream-prefix" = "app" } }
  }
}

resource "aws_ecs_service" "app" {
  name                              = var.name
  cluster                           = aws_ecs_cluster.main.id
  task_definition                   = aws_ecs_task_definition.app.arn
  desired_count                     = var.bootstrap ? 0 : 2
  launch_type                       = "FARGATE"
  health_check_grace_period_seconds = 90
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = aws_subnet.app[*].id
    security_groups  = [aws_security_group.app.id]
    assign_public_ip = false
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.app.arn
    container_name   = "app"
    container_port   = 3000
  }
  depends_on = [aws_lb_listener.app]
  lifecycle { ignore_changes = [task_definition, desired_count] }
}
resource "aws_appautoscaling_target" "app" {
  min_capacity       = var.bootstrap ? 0 : 2
  max_capacity       = 6
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.app.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}
resource "aws_appautoscaling_policy" "cpu" {
  name               = "cpu-tracking"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.app.resource_id
  scalable_dimension = aws_appautoscaling_target.app.scalable_dimension
  service_namespace  = aws_appautoscaling_target.app.service_namespace
  target_tracking_scaling_policy_configuration {
    target_value = 60
    predefined_metric_specification { predefined_metric_type = "ECSServiceAverageCPUUtilization" }
    scale_in_cooldown  = 180
    scale_out_cooldown = 60
  }
}
resource "aws_ecs_task_definition" "worker" {
  family                   = "${var.name}-worker"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.worker_task.arn
  container_definitions = jsonencode([{ name = "worker", image = "${aws_ecr_repository.app.repository_url}:${var.image_tag}", essential = true,
    command          = ["node", "scripts/background-worker.mjs"],
    environment      = concat(local.environment, [{ name = "WORKER_ONCE", value = "true" }, { name = "OPERATIONS_URL", value = "http://${aws_lb.app.dns_name}/mcp" }, { name = "OPERATIONS_ACTOR_ID", value = "aws-operations" }]),
    secrets          = [{ name = "MCP_SIGNING_KEY", valueFrom = aws_secretsmanager_secret.runtime["MCP_SIGNING_KEY"].arn }],
    logConfiguration = { logDriver = "awslogs", options = { "awslogs-group" = aws_cloudwatch_log_group.app.name, "awslogs-region" = var.aws_region, "awslogs-stream-prefix" = "worker" } }
  }])

}
resource "aws_iam_role" "scheduler" {
  name               = "${var.name}-scheduler"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "scheduler.amazonaws.com" }, Action = "sts:AssumeRole", Condition = { StringEquals = { "aws:SourceAccount" = data.aws_caller_identity.current.account_id } } }] })
}
resource "aws_iam_role_policy" "scheduler" {
  role = aws_iam_role.scheduler.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [
    { Effect = "Allow", Action = "ecs:RunTask", Resource = "${split(":", aws_ecs_task_definition.worker.arn)[0]}:${join(":", slice(split(":", aws_ecs_task_definition.worker.arn), 1, 6))}:*", Condition = { ArnEquals = { "ecs:cluster" = aws_ecs_cluster.main.arn } } },
    { Effect = "Allow", Action = "iam:PassRole", Resource = [aws_iam_role.execution.arn, aws_iam_role.task.arn, aws_iam_role.worker_task.arn], Condition = { StringEquals = { "iam:PassedToService" = "ecs-tasks.amazonaws.com" } } },
    { Effect = "Allow", Action = "sqs:SendMessage", Resource = aws_sqs_queue.scheduler.arn }
  ] })
}
resource "aws_sqs_queue" "scheduler" {
  name                      = "${var.name}-scheduler-dlq"
  message_retention_seconds = 1209600
  sqs_managed_sse_enabled   = true
}
resource "aws_scheduler_schedule" "operations" {
  name                = "${var.name}-operations"
  schedule_expression = "rate(15 minutes)"
  state               = var.bootstrap ? "DISABLED" : "ENABLED"
  flexible_time_window { mode = "OFF" }
  target {
    arn      = aws_ecs_cluster.main.arn
    role_arn = aws_iam_role.scheduler.arn
    ecs_parameters {
      task_definition_arn = trimsuffix(aws_ecs_task_definition.worker.arn, ":${aws_ecs_task_definition.worker.revision}")
      launch_type         = "FARGATE"
      task_count          = 1
      network_configuration {
        subnets          = aws_subnet.app[*].id
        security_groups  = [aws_security_group.app.id]
        assign_public_ip = false
      }
    }
    dead_letter_config { arn = aws_sqs_queue.scheduler.arn }
    retry_policy {
      maximum_event_age_in_seconds = 900
      maximum_retry_attempts       = 2
    }
  }
}

variable "ai_enabled" { default = false }
variable "ai_provider" {
  default = "bedrock"
  validation {
    condition     = contains(["bedrock", "gemini", "openai"], var.ai_provider)
    error_message = "AI provider must be bedrock, gemini, or openai."
  }
}
variable "bedrock_chat_model_id" { default = "" }
variable "openai_base_url" {
  type    = string
  default = ""
}
variable "openai_chat_model" {
  type    = string
  default = ""
}
variable "openai_embedding_model" {
  type    = string
  default = ""
}
variable "openai_disable_thinking" {
  type    = bool
  default = false
}
variable "openai_embedding_input_type" {
  type    = bool
  default = false
}

resource "aws_iam_role" "worker_task" {
  name               = "${var.name}-worker-task"
  assume_role_policy = aws_iam_role.execution.assume_role_policy
}

resource "aws_iam_role" "bootstrap" {
  name               = "${var.name}-bootstrap"
  assume_role_policy = aws_iam_role.execution.assume_role_policy
}
resource "aws_iam_role_policy" "bootstrap" {
  role = aws_iam_role.bootstrap.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [
    { Effect = "Allow", Action = "secretsmanager:GetSecretValue", Resource = [aws_db_instance.main.master_user_secret[0].secret_arn, aws_secretsmanager_secret.database_credentials.arn] },
    { Effect = "Allow", Action = "secretsmanager:PutSecretValue", Resource = [aws_secretsmanager_secret.database_credentials.arn, aws_secretsmanager_secret.runtime["DATABASE_URL"].arn] }
  ] })
}
resource "aws_ecs_task_definition" "bootstrap" {
  family                   = "${var.name}-bootstrap"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.bootstrap.arn
  container_definitions = jsonencode([{
    name    = "bootstrap", image = "${aws_ecr_repository.app.repository_url}:${var.image_tag}", essential = true,
    command = ["node", "scripts/bootstrap-database.mjs"],
    environment = [
      { name = "AWS_REGION", value = var.aws_region },
      { name = "MASTER_SECRET_ARN", value = aws_db_instance.main.master_user_secret[0].secret_arn },
      { name = "DATABASE_CREDENTIALS_SECRET_ARN", value = aws_secretsmanager_secret.database_credentials.arn },
      { name = "DATABASE_URL_SECRET_ARN", value = aws_secretsmanager_secret.runtime["DATABASE_URL"].arn },
      { name = "DATABASE_PROXY_ENDPOINT", value = aws_db_proxy.main.endpoint },
      { name = "DATABASE_CA_FILE", value = "/app/certs/rds-global-bundle.pem" }
    ],
    logConfiguration = { logDriver = "awslogs", options = { "awslogs-group" = aws_cloudwatch_log_group.app.name, "awslogs-region" = var.aws_region, "awslogs-stream-prefix" = "bootstrap" } }
  }])
}
output "bootstrap_task" { value = aws_ecs_task_definition.bootstrap.arn }
