resource "aws_sns_topic" "alarms" { name = "${var.name}-alarms" }
resource "aws_sns_topic_subscription" "email" {
  count     = var.alarm_email != "" ? 1 : 0
  topic_arn = aws_sns_topic.alarms.arn
  protocol  = "email"
  endpoint  = var.alarm_email
}
resource "aws_cloudwatch_event_rule" "worker_failed" {
  name = "${var.name}-worker-failed"
  event_pattern = jsonencode({ source = ["aws.ecs"], "detail-type" = ["ECS Task State Change"], detail = {
    clusterArn        = [aws_ecs_cluster.main.arn], lastStatus = ["STOPPED"],
    taskDefinitionArn = [{ prefix = trimsuffix(aws_ecs_task_definition.worker.arn, ":${aws_ecs_task_definition.worker.revision}") }],
    "$or"             = [{ containers = { exitCode = [{ "anything-but" = 0 }] } }, { stopCode = ["TaskFailedToStart"] }]
  } })
}
resource "aws_cloudwatch_event_target" "worker_failed" {
  rule = aws_cloudwatch_event_rule.worker_failed.name
  arn  = aws_cloudwatch_log_group.app.arn
}
resource "aws_cloudwatch_log_resource_policy" "events" {
  policy_name     = "${var.name}-events"
  policy_document = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "events.amazonaws.com" }, Action = ["logs:CreateLogStream", "logs:PutLogEvents"], Resource = "${aws_cloudwatch_log_group.app.arn}:*", Condition = { ArnEquals = { "aws:SourceArn" = aws_cloudwatch_event_rule.worker_failed.arn } } }] })
}
resource "aws_cloudwatch_log_metric_filter" "worker_failed" {
  name           = "WorkerFailures"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ ($.event = \"operations_failed\") || ($.detail.lastStatus = \"STOPPED\") }"
  metric_transformation {
    name      = "WorkerFailures"
    namespace = var.name
    value     = "1"
  }
}
resource "aws_cloudwatch_metric_alarm" "worker_failed" {
  alarm_name          = "${var.name}-worker-failed"
  namespace           = var.name
  metric_name         = "WorkerFailures"
  statistic           = "Sum"
  period              = 900
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alarms.arn]
}
resource "aws_cloudwatch_metric_alarm" "scheduler_failed" {
  alarm_name          = "${var.name}-scheduler-dlq"
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  dimensions          = { QueueName = aws_sqs_queue.scheduler.name }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  alarm_actions       = [aws_sns_topic.alarms.arn]
}
resource "aws_cloudwatch_metric_alarm" "unhealthy" {
  alarm_name          = "${var.name}-unhealthy-targets"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "UnHealthyHostCount"
  dimensions          = { TargetGroup = aws_lb_target_group.app.arn_suffix, LoadBalancer = aws_lb.app.arn_suffix }
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 3
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  alarm_actions       = [aws_sns_topic.alarms.arn]
}
