variable "admin_access" {
  type = object({
    hostname              = string
    private_zone_id       = optional(string, "")
    certificate_arn       = string
    ca_bundle_key         = string
    ca_bundle_version     = string
    vpn_security_group_id = optional(string)
    vpn_cidrs             = optional(set(string), [])
    crl                   = optional(object({ key = string, version = string }))
  })
  default = null
  validation {
    condition = var.admin_access == null ? true : alltrue([
      can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", var.admin_access.hostname)),
      startswith(var.admin_access.ca_bundle_key, "pki/"),
      var.admin_access.ca_bundle_version != "",
      var.admin_vpn != null ? (var.admin_access.vpn_security_group_id == null && length(var.admin_access.vpn_cidrs) == 0) : var.admin_access.vpn_security_group_id != null ? (
        can(regex("^sg-[0-9a-f]+$", var.admin_access.vpn_security_group_id)) &&
        length(var.admin_access.vpn_cidrs) == 0
        ) : (
        length(var.admin_access.vpn_cidrs) > 0 &&
        alltrue([for cidr in var.admin_access.vpn_cidrs : can(cidrhost(cidr, 0)) && !endswith(cidr, "/0")])
      ),
      var.admin_vpn != null || var.admin_access.private_zone_id != "",
      var.admin_access.certificate_arn != "",
      var.admin_access.crl == null ? true : (startswith(var.admin_access.crl.key, "pki/") && var.admin_access.crl.version != ""),
    ])
    error_message = "Configure private DNS, an ACM server certificate, a versioned pki/ CA bundle and either the VPN security group or routed CIDRs."
  }
}

variable "require_private_admin" {
  type    = bool
  default = false
  validation {
    condition     = !var.require_private_admin || var.admin_access != null
    error_message = "Provision and verify private admin access before requiring it."
  }
}

locals {
  admin_access = var.admin_access == null ? {} : { admin = var.admin_access }
}

resource "aws_lb_trust_store" "admin" {
  for_each                                 = local.admin_access
  name                                     = "${substr(var.name, 0, 26)}-admin"
  ca_certificates_bundle_s3_bucket         = aws_s3_bucket.files.id
  ca_certificates_bundle_s3_key            = each.value.ca_bundle_key
  ca_certificates_bundle_s3_object_version = each.value.ca_bundle_version
}

resource "aws_lb_trust_store_revocation" "admin" {
  for_each                      = { for key, value in local.admin_access : key => value if value.crl != null }
  trust_store_arn               = aws_lb_trust_store.admin[each.key].arn
  revocations_s3_bucket         = aws_s3_bucket.files.id
  revocations_s3_key            = each.value.crl.key
  revocations_s3_object_version = each.value.crl.version
}

resource "aws_vpc_security_group_ingress_rule" "admin_vpn" {
  for_each                     = { for key, value in local.admin_access : key => value if value.vpn_security_group_id != null || var.admin_vpn != null }
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = var.admin_vpn != null ? aws_security_group.admin_vpn[each.key].id : each.value.vpn_security_group_id
  from_port                    = 443
  to_port                      = 443
  ip_protocol                  = "tcp"
}

resource "aws_vpc_security_group_ingress_rule" "admin_vpn_cidr" {
  for_each          = var.admin_access == null ? toset([]) : var.admin_access.vpn_cidrs
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = strcontains(each.key, ":") ? null : each.key
  cidr_ipv6         = strcontains(each.key, ":") ? each.key : null
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
}

resource "aws_lb_target_group" "admin" {
  for_each             = local.admin_access
  name                 = "${substr(var.name, 0, 26)}-admin"
  protocol             = "HTTP"
  port                 = 3000
  target_type          = "ip"
  vpc_id               = aws_vpc.main.id
  deregistration_delay = 30
  health_check {
    path    = "/api/health?probe=ready"
    matcher = "200"
  }
}

resource "aws_lb_listener" "admin" {
  for_each          = local.admin_access
  load_balancer_arn = aws_lb.app.arn
  port              = 443
  protocol          = "HTTPS"
  certificate_arn   = each.value.certificate_arn
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  mutual_authentication {
    mode                             = "verify"
    trust_store_arn                  = aws_lb_trust_store.admin[each.key].arn
    ignore_client_certificate_expiry = false
  }
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      status_code  = "404"
    }
  }
}

resource "aws_lb_listener_rule" "admin_root" {
  for_each     = local.admin_access
  listener_arn = aws_lb_listener.admin[each.key].arn
  priority     = 10
  condition {
    host_header { values = [each.value.hostname] }
  }
  condition {
    path_pattern { values = ["/"] }
  }
  action {
    type = "redirect"
    redirect {
      path        = "/admin"
      status_code = "HTTP_302"
    }
  }
}

resource "aws_lb_listener_rule" "admin_routes" {
  for_each     = local.admin_access
  listener_arn = aws_lb_listener.admin[each.key].arn
  priority     = 20
  condition {
    host_header { values = [each.value.hostname] }
  }
  condition {
    path_pattern { values = ["/admin", "/api/*", "/_next/*", "/fonts/*"] }
  }
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.admin[each.key].arn
  }
}

data "aws_route53_zone" "admin" {
  for_each = var.admin_vpn == null ? local.admin_access : {}
  zone_id  = each.value.private_zone_id
}

resource "aws_route53_record" "admin" {
  for_each = local.admin_access
  zone_id  = var.admin_vpn != null ? aws_route53_zone.admin[each.key].zone_id : each.value.private_zone_id
  name     = each.value.hostname
  type     = "A"
  lifecycle {
    precondition {
      condition     = var.admin_vpn != null || try(data.aws_route53_zone.admin[each.key].private_zone, false)
      error_message = "The administration hostname must be in a private hosted zone."
    }
  }
  alias {
    name                   = aws_lb.app.dns_name
    zone_id                = aws_lb.app.zone_id
    evaluate_target_health = true
  }
}

resource "aws_ecs_task_definition" "admin" {
  for_each                 = local.admin_access
  family                   = "${var.name}-admin"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "512"
  memory                   = "2048"
  execution_role_arn       = aws_iam_role.execution.arn
  task_role_arn            = aws_iam_role.task.arn
  container_definitions = jsonencode([merge(local.app_container, {
    environment = concat(
      [for setting in local.http_environment : setting if !contains(["APP_ORIGIN", "ADMIN_SURFACE", "PASSKEYS_ENABLED", "AUTH_CLIENT_IP_HEADER"], setting.name)],
      [
        { name = "APP_ORIGIN", value = "https://${each.value.hostname}" },
        { name = "ADMIN_SURFACE", value = "private" },
        { name = "PASSKEYS_ENABLED", value = tostring(var.passkeys_enabled) },
      ]
    ),
    logConfiguration = { logDriver = "awslogs", options = {
      "awslogs-group"         = aws_cloudwatch_log_group.app.name,
      "awslogs-region"        = var.aws_region,
      "awslogs-stream-prefix" = "admin"
    } }
  })])
}

resource "aws_ecs_service" "admin" {
  for_each                          = local.admin_access
  name                              = "${var.name}-admin"
  cluster                           = aws_ecs_cluster.main.id
  task_definition                   = aws_ecs_task_definition.admin[each.key].arn
  desired_count                     = 2
  launch_type                       = "FARGATE"
  health_check_grace_period_seconds = 90
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets         = aws_subnet.app[*].id
    security_groups = [aws_security_group.app.id]
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.admin[each.key].arn
    container_name   = "app"
    container_port   = 3000
  }
  depends_on = [aws_lb_listener_rule.admin_routes]
  lifecycle { ignore_changes = [task_definition] }
}

output "admin_service" {
  value = try(aws_ecs_service.admin["admin"].name, null)
}
