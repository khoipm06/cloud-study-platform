variable "vapid_subject" {
  description = "Operator contact URI for Web Push."
  type        = string
  default     = ""
  validation {
    condition     = var.vapid_subject == "" || can(regex("^(mailto:[^@[:space:]]+@[^@[:space:]]+|https://[^@/?#[:space:]]+(/[^[:space:]]*)?)$", var.vapid_subject))
    error_message = "Use a mailto address or an HTTPS contact URI."
  }
}

variable "judge0_url" {
  description = "HTTPS base URL of the dedicated Judge0 service."
  type        = string
  default     = ""
  validation {
    condition     = var.judge0_url == "" || can(regex("^https://[^@/?#[:space:]]+(/[^?#[:space:]]*)?$", var.judge0_url))
    error_message = "Use an HTTPS base URL without credentials, query, or fragment."
  }
}

variable "av_scan_url" {
  description = "HTTPS endpoint of the community attachment scanner."
  type        = string
  default     = ""
  validation {
    condition     = var.av_scan_url == "" || can(regex("^https://[^@/?#[:space:]]+(/[^?#[:space:]]*)?$", var.av_scan_url))
    error_message = "Use an HTTPS endpoint without credentials, query, or fragment."
  }
}

locals {
  http_integrations = [
    for name, value in {
      VAPID_SUBJECT = var.vapid_subject
      JUDGE0_URL    = var.judge0_url
      AV_SCAN_URL   = var.av_scan_url
    } : { name = name, value = value } if value != ""
  ]
}
