# Reuse the account's GitHub OIDC provider when one already exists, or set create_github_oidc_provider = true.
variable "github_oidc_provider_arn" {
  type    = string
  default = ""
}
variable "create_github_oidc_provider" {
  type    = bool
  default = false
}
resource "aws_iam_openid_connect_provider" "github" {
  count           = var.create_github_oidc_provider && var.github_oidc_provider_arn == "" ? 1 : 0
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1", "1c58a3a8518e8759bf075b76b750d4f2df264fcd"]
}
locals {
  github_oidc_arn = var.github_oidc_provider_arn != "" ? var.github_oidc_provider_arn : aws_iam_openid_connect_provider.github[0].arn
}
resource "aws_iam_role" "deploy" {
  name               = "${var.name}-deploy"
  assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Federated = local.github_oidc_arn }, Action = "sts:AssumeRoleWithWebIdentity", Condition = { StringEquals = { "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com", "token.actions.githubusercontent.com:sub" = "repo:${var.github_repository}:environment:production" } } }] })
}
resource "aws_iam_role_policy" "deploy" {
  role = aws_iam_role.deploy.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [
    { Effect = "Allow", Action = "ecr:GetAuthorizationToken", Resource = "*" },
    { Effect = "Allow", Action = ["ecr:DescribeImages", "ecr:BatchGetImage", "ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage"], Resource = aws_ecr_repository.app.arn },
    { Effect = "Allow", Action = ["ecs:DescribeTaskDefinition", "ecs:RegisterTaskDefinition"], Resource = "*" },
    { Effect = "Allow", Action = ["ecs:UpdateService", "ecs:DescribeServices"], Resource = concat([aws_ecs_service.app.id], [for service in aws_ecs_service.admin : service.id]) },
    { Effect = "Allow", Action = "ecs:RunTask", Resource = "arn:aws:ecs:${var.aws_region}:${data.aws_caller_identity.current.account_id}:task-definition/${var.name}:*", Condition = { ArnEquals = { "ecs:cluster" = aws_ecs_cluster.main.arn } } },
    { Effect = "Allow", Action = "ecs:DescribeTasks", Resource = "arn:aws:ecs:${var.aws_region}:${data.aws_caller_identity.current.account_id}:task/${aws_ecs_cluster.main.name}/*" },
    { Effect = "Allow", Action = "iam:PassRole", Resource = [aws_iam_role.execution.arn, aws_iam_role.task.arn, aws_iam_role.worker_task.arn], Condition = { StringEquals = { "iam:PassedToService" = "ecs-tasks.amazonaws.com" } } }
  ] })
}
output "deployment_role" { value = aws_iam_role.deploy.arn }
output "repository_url" { value = aws_ecr_repository.app.repository_url }
output "database_proxy_endpoint" { value = aws_db_proxy.main.endpoint }
output "database_credentials_secret" { value = aws_secretsmanager_secret.database_credentials.arn }
output "runtime_secret_arns" { value = { for key, secret in aws_secretsmanager_secret.runtime : key => secret.arn } }
output "ecs_cluster" { value = aws_ecs_cluster.main.name }
output "ecs_service" { value = aws_ecs_service.app.name }
output "worker_family" { value = aws_ecs_task_definition.worker.family }
output "app_subnets" { value = aws_subnet.app[*].id }
output "app_security_group" { value = aws_security_group.app.id }
output "bucket" { value = aws_s3_bucket.files.id }
