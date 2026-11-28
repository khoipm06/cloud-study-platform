#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT

register() {
  aws ecs describe-task-definition --task-definition "$1" --query taskDefinition |
    jq --arg image "$IMAGE" 'del(.taskDefinitionArn,.revision,.status,.requiresAttributes,.compatibilities,.registeredAt,.registeredBy,.deregisteredAt) | .containerDefinitions[0].image=$image' > "$work/task.json"
  aws ecs register-task-definition --cli-input-json "file://$work/task.json" --query taskDefinition.taskDefinitionArn --output text
}
current_task="$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" --query 'services[0].taskDefinition' --output text)"
app_family="${current_task##*/}"
app_task="$(register "${app_family%:*}")"
migration="$(aws ecs run-task --cluster "$CLUSTER" --task-definition "$app_task" --launch-type FARGATE --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SECURITY_GROUP],assignPublicIp=DISABLED}" --overrides '{"containerOverrides":[{"name":"app","command":["sh","-c","node scripts/migrate-postgres.mjs && node scripts/provision-operations.mjs && node scripts/publish-curriculum.mjs && node scripts/backfill-embeddings.mjs"]}]}' --query 'tasks[0].taskArn' --output text)"
if [[ "$migration" == None || -z "$migration" ]]; then
  echo 'ECS did not start the migration task.' >&2
  exit 1
fi
aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$migration"
exit_code="$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$migration" --query 'tasks[0].containers[0].exitCode' --output text)"
if [[ "$exit_code" != 0 ]]; then
  aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$migration" --query 'tasks[0].{Reason:stoppedReason,Containers:containers[].{Name:name,Reason:reason,Exit:exitCode}}'
  exit 1
fi
aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --task-definition "$app_task" --force-new-deployment > /dev/null
aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" --query 'services[0]' |
  jq -e --arg task "$app_task" '.taskDefinition == $task and .runningCount == .desiredCount and .runningCount > 0 and .deployments[0].rolloutState == "COMPLETED"' > /dev/null
curl --fail --silent --show-error --retry 3 --max-time 15 "${APP_URL%/}/api/health?probe=ready" |
  jq -e '.ok and .checks.database and .checks.storage'
register "$WORKER_FAMILY" > /dev/null
