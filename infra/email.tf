variable "ses_sender" {
  type    = string
  default = ""
  validation {
    condition     = var.ses_sender == "" || can(regex("^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$", var.ses_sender))
    error_message = "Use a verified SES sender address."
  }
}

data "aws_partition" "current" {}

resource "aws_iam_role_policy" "send_email" {
  count = var.ses_sender == "" ? 0 : 1
  role  = aws_iam_role.task.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "ses:SendEmail"
      Resource = "arn:${data.aws_partition.current.partition}:ses:${var.aws_region}:${data.aws_caller_identity.current.account_id}:identity/${split("@", var.ses_sender)[1]}"
      Condition = {
        StringEquals = { "ses:FromAddress" = var.ses_sender }
      }
    }]
  })
}
