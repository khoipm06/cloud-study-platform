resource "aws_acm_certificate" "edge" {
  count             = local.cloudfront_managed_certificate ? 1 : 0
  provider          = aws.edge
  domain_name       = var.domain_name
  validation_method = "DNS"
  lifecycle { create_before_destroy = true }
}
resource "aws_route53_record" "certificate" {
  for_each = local.cloudfront_managed_certificate ? { for option in aws_acm_certificate.edge[0].domain_validation_options : option.domain_name => option } : {}
  zone_id  = var.zone_id
  name     = each.value.resource_record_name
  type     = each.value.resource_record_type
  records  = [each.value.resource_record_value]
  ttl      = 60
}
resource "aws_acm_certificate_validation" "edge" {
  count                   = local.cloudfront_managed_certificate ? 1 : 0
  provider                = aws.edge
  certificate_arn         = aws_acm_certificate.edge[0].arn
  validation_record_fqdns = [for record in aws_route53_record.certificate : record.fqdn]
}
resource "aws_wafv2_web_acl" "edge" {
  count    = local.use_cloudfront ? 1 : 0
  provider = aws.edge
  name     = var.name
  scope    = "CLOUDFRONT"
  default_action {
    allow {}
  }
  rule {
    name     = "managed-common"
    priority = 1
    override_action {
      none {}
    }
    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
        rule_action_override {
          name = "SizeRestrictions_BODY"
          action_to_use {
            count {}
          }
        }
        rule_action_override {
          name = "CrossSiteScripting_BODY"
          action_to_use {
            count {}
          }
        }
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "CommonRules"
      sampled_requests_enabled   = false
    }
  }
  rule {
    name     = "block-body-xss"
    priority = 2
    action {
      block {}
    }
    statement {
      and_statement {
        statement {
          label_match_statement {
            scope = "LABEL"
            key   = "awswaf:managed:aws:core-rule-set:CrossSiteScripting_Body"
          }
        }
        statement {
          not_statement {
            statement {
              # The authenticated tutor upload parses binary documents as text.
              and_statement {
                statement {
                  byte_match_statement {
                    field_to_match {
                      uri_path {}
                    }
                    positional_constraint = "EXACTLY"
                    search_string         = "/api/tutor-document"
                    text_transformation {
                      priority = 0
                      type     = "NONE"
                    }
                  }
                }
                statement {
                  byte_match_statement {
                    field_to_match {
                      method {}
                    }
                    positional_constraint = "EXACTLY"
                    search_string         = "POST"
                    text_transformation {
                      priority = 0
                      type     = "NONE"
                    }
                  }
                }
                statement {
                  byte_match_statement {
                    field_to_match {
                      single_header { name = "content-type" }
                    }
                    positional_constraint = "STARTS_WITH"
                    search_string         = "multipart/form-data;"
                    text_transformation {
                      priority = 0
                      type     = "LOWERCASE"
                    }
                  }
                }
                statement {
                  byte_match_statement {
                    field_to_match {
                      single_header { name = "x-mo-hoc" }
                    }
                    positional_constraint = "EXACTLY"
                    search_string         = "1"
                    text_transformation {
                      priority = 0
                      type     = "NONE"
                    }
                  }
                }
                statement {
                  byte_match_statement {
                    field_to_match {
                      single_header { name = "cookie" }
                    }
                    positional_constraint = "CONTAINS"
                    search_string         = "__Host-mohoc-session="
                    text_transformation {
                      priority = 0
                      type     = "NONE"
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "BlockBodyXss"
      sampled_requests_enabled   = false
    }
  }
  rule {
    name     = "ip-rate"
    priority = 3
    action {
      block {}
    }
    statement {
      rate_based_statement {
        limit              = 2000
        aggregate_key_type = "IP"
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "RequestRate"
      sampled_requests_enabled   = false
    }
  }
  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "StudyWaf"
    sampled_requests_enabled   = false
  }
}
resource "aws_cloudfront_vpc_origin" "app" {
  count = local.use_cloudfront ? 1 : 0
  vpc_origin_endpoint_config {
    name                   = var.name
    arn                    = aws_lb.app.arn
    http_port              = 80
    https_port             = 443
    origin_protocol_policy = "http-only"
    origin_ssl_protocols {
      items    = ["TLSv1.2"]
      quantity = 1
    }
  }
  depends_on = [aws_lb_listener.app, aws_vpc_security_group_ingress_rule.cloudfront]
}
resource "aws_cloudfront_cache_policy" "dynamic" {
  count       = local.use_cloudfront ? 1 : 0
  name        = "${var.name}-dynamic"
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 0
  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config { cookie_behavior = "none" }
    headers_config { header_behavior = "none" }
    query_strings_config { query_string_behavior = "none" }
  }
}
resource "aws_cloudfront_origin_request_policy" "all" {
  count = local.use_cloudfront ? 1 : 0
  name  = "${var.name}-all-viewer"
  cookies_config { cookie_behavior = "all" }
  headers_config {
    header_behavior = "allViewerAndWhitelistCloudFront"
    headers { items = ["CloudFront-Viewer-Address"] }
  }
  query_strings_config { query_string_behavior = "all" }
}
resource "aws_cloudfront_cache_policy" "static" {
  count       = local.use_cloudfront ? 1 : 0
  name        = "${var.name}-immutable"
  min_ttl     = 31536000
  default_ttl = 31536000
  max_ttl     = 31536000
  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true
    cookies_config { cookie_behavior = "none" }
    headers_config { header_behavior = "none" }
    query_strings_config { query_string_behavior = "none" }
  }
}
resource "aws_cloudfront_distribution" "app" {
  count           = local.use_cloudfront ? 1 : 0
  enabled         = true
  is_ipv6_enabled = true
  aliases         = local.has_custom_domain ? [var.domain_name] : []
  web_acl_id      = aws_wafv2_web_acl.edge[0].arn
  origin {
    domain_name = aws_lb.app.dns_name
    origin_id   = "application"
    vpc_origin_config { vpc_origin_id = aws_cloudfront_vpc_origin.app[0].id }
  }
  default_cache_behavior {
    target_origin_id         = "application"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    cache_policy_id          = aws_cloudfront_cache_policy.dynamic[0].id
    origin_request_policy_id = aws_cloudfront_origin_request_policy.all[0].id
  }
  ordered_cache_behavior {
    path_pattern           = "/_next/static/*"
    target_origin_id       = "application"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    cache_policy_id        = aws_cloudfront_cache_policy.static[0].id
    compress               = true
  }
  dynamic "ordered_cache_behavior" {
    for_each = toset(["/api/*", "/mcp*"])
    content {
      path_pattern             = ordered_cache_behavior.value
      target_origin_id         = "application"
      viewer_protocol_policy   = "https-only"
      allowed_methods          = ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"]
      cached_methods           = ["GET", "HEAD"]
      cache_policy_id          = aws_cloudfront_cache_policy.dynamic[0].id
      origin_request_policy_id = aws_cloudfront_origin_request_policy.all[0].id
    }
  }
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
  viewer_certificate {
    cloudfront_default_certificate = !local.has_custom_domain
    acm_certificate_arn            = local.cloudfront_managed_certificate ? aws_acm_certificate_validation.edge[0].certificate_arn : (local.has_custom_domain ? var.cloudfront_certificate_arn : null)
    ssl_support_method             = local.has_custom_domain ? "sni-only" : null
    minimum_protocol_version       = local.has_custom_domain ? "TLSv1.2_2021" : "TLSv1"
  }
}
resource "aws_route53_record" "app" {
  count   = local.cloudfront_route53 ? 1 : 0
  zone_id = var.zone_id
  name    = var.domain_name
  type    = "A"
  alias {
    name                   = aws_cloudfront_distribution.app[0].domain_name
    zone_id                = aws_cloudfront_distribution.app[0].hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_security_group" "vpc_link" {
  count  = local.use_cloudfront ? 0 : 1
  name   = "${var.name}-vpc-link"
  vpc_id = aws_vpc.main.id
}
resource "aws_vpc_security_group_egress_rule" "vpc_link_alb" {
  count                        = local.use_cloudfront ? 0 : 1
  security_group_id            = aws_security_group.vpc_link[0].id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}
resource "aws_vpc_security_group_ingress_rule" "alb_vpc_link" {
  count                        = local.use_cloudfront ? 0 : 1
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.vpc_link[0].id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}
resource "aws_apigatewayv2_vpc_link" "app" {
  count              = local.use_cloudfront ? 0 : 1
  name               = var.name
  security_group_ids = [aws_security_group.vpc_link[0].id]
  subnet_ids         = aws_subnet.app[*].id
}
resource "aws_apigatewayv2_api" "app" {
  count         = local.use_cloudfront ? 0 : 1
  name          = var.name
  protocol_type = "HTTP"
}
resource "aws_apigatewayv2_integration" "app" {
  count                  = local.use_cloudfront ? 0 : 1
  api_id                 = aws_apigatewayv2_api.app[0].id
  integration_type       = "HTTP_PROXY"
  integration_uri        = aws_lb_listener.app.arn
  integration_method     = "ANY"
  connection_type        = "VPC_LINK"
  connection_id          = aws_apigatewayv2_vpc_link.app[0].id
  payload_format_version = "1.0"
  request_parameters = {
    "overwrite:header.x-mo-hoc-client-ip" = "$context.identity.sourceIp"
  }
}
resource "aws_apigatewayv2_route" "app" {
  count     = local.use_cloudfront ? 0 : 1
  api_id    = aws_apigatewayv2_api.app[0].id
  route_key = "$default"
  target    = "integrations/${aws_apigatewayv2_integration.app[0].id}"
}
resource "aws_apigatewayv2_stage" "app" {
  count       = local.use_cloudfront ? 0 : 1
  api_id      = aws_apigatewayv2_api.app[0].id
  name        = "$default"
  auto_deploy = true
}

resource "aws_apigatewayv2_domain_name" "app" {
  count       = local.api_custom_domain ? 1 : 0
  domain_name = var.domain_name
  domain_name_configuration {
    certificate_arn = var.api_gateway_certificate_arn
    endpoint_type   = "REGIONAL"
    security_policy = "TLS_1_2"
  }
}

resource "aws_apigatewayv2_api_mapping" "app" {
  count       = local.api_custom_domain ? 1 : 0
  api_id      = aws_apigatewayv2_api.app[0].id
  domain_name = aws_apigatewayv2_domain_name.app[0].id
  stage       = aws_apigatewayv2_stage.app[0].id
}

resource "aws_route53_record" "api" {
  count   = local.api_custom_domain && var.zone_id != "" ? 1 : 0
  zone_id = var.zone_id
  name    = var.domain_name
  type    = "A"
  alias {
    name                   = aws_apigatewayv2_domain_name.app[0].domain_name_configuration[0].target_domain_name
    zone_id                = aws_apigatewayv2_domain_name.app[0].domain_name_configuration[0].hosted_zone_id
    evaluate_target_health = false
  }
}

output "api_gateway_dns_target" {
  value = local.api_custom_domain ? aws_apigatewayv2_domain_name.app[0].domain_name_configuration[0].target_domain_name : null
}
output "cloudfront_domain" { value = local.use_cloudfront ? aws_cloudfront_distribution.app[0].domain_name : null }
output "cloudfront_url" { value = local.effective_origin }
output "app_url" { value = local.effective_origin }
