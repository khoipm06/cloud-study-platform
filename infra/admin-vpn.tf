variable "admin_vpn" {
  type = object({
    server_certificate_arn = string
    client_cidr            = string
  })
  default = null
}

locals {
  admin_vpn = var.admin_vpn == null ? {} : { admin = var.admin_vpn }
}

resource "aws_route53_zone" "admin" {
  for_each = var.admin_vpn == null ? {} : local.admin_access
  name     = each.value.hostname
  vpc { vpc_id = aws_vpc.main.id }
}

resource "aws_security_group" "admin_vpn" {
  for_each = local.admin_vpn
  name     = "${var.name}-admin-vpn"
  vpc_id   = aws_vpc.main.id
}

resource "aws_vpc_security_group_egress_rule" "vpn_admin" {
  for_each                     = local.admin_vpn
  security_group_id            = aws_security_group.admin_vpn[each.key].id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 443
  to_port                      = 443
}

resource "aws_ec2_client_vpn_endpoint" "admin" {
  for_each               = local.admin_vpn
  description            = "Private administration access"
  server_certificate_arn = each.value.server_certificate_arn
  client_cidr_block      = each.value.client_cidr
  split_tunnel           = true
  transport_protocol     = "udp"
  vpc_id                 = aws_vpc.main.id
  security_group_ids     = [aws_security_group.admin_vpn[each.key].id]
  dns_servers            = [cidrhost(aws_vpc.main.cidr_block, 2)]
  authentication_options {
    type                       = "certificate-authentication"
    root_certificate_chain_arn = each.value.server_certificate_arn
  }
  connection_log_options {
    enabled               = true
    cloudwatch_log_group  = aws_cloudwatch_log_group.app.name
    cloudwatch_log_stream = aws_cloudwatch_log_stream.admin_vpn[each.key].name
  }
}

resource "aws_cloudwatch_log_stream" "admin_vpn" {
  for_each       = local.admin_vpn
  name           = "admin-vpn"
  log_group_name = aws_cloudwatch_log_group.app.name
}

resource "aws_ec2_client_vpn_network_association" "admin" {
  for_each               = var.admin_vpn == null ? {} : { for index, subnet in aws_subnet.app : tostring(index) => subnet.id }
  client_vpn_endpoint_id = aws_ec2_client_vpn_endpoint.admin["admin"].id
  subnet_id              = each.value
}

resource "aws_ec2_client_vpn_authorization_rule" "admin" {
  for_each               = local.admin_vpn
  client_vpn_endpoint_id = aws_ec2_client_vpn_endpoint.admin[each.key].id
  target_network_cidr    = aws_vpc.main.cidr_block
  authorize_all_groups   = true
}

output "admin_vpn_endpoint" {
  value = try(aws_ec2_client_vpn_endpoint.admin["admin"].id, null)
}
