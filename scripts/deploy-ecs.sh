#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -r "$work"' EXIT

register() {
  aws ecs describe-task-definition --task-definition "$1" --query taskDefinition |
    jq --arg image "$IMAGE" 'del(.taskDefinitionArn,.revision,.status,.requiresAttributes,.compatibilities,.registeredAt,.registeredBy,.deregisteredAt) | .containerDefinitions[0].image=$image' > "$work/task.json"
  aws ecs register-task-definition --cli-input-json "file://$work/task.json" --query taskDefinition.taskDefinitionArn --output text
}
register_service() {
  local current family
  current="$(aws ecs describe-services --cluster "$CLUSTER" --services "$1" --query 'services[0].taskDefinition' --output text)"
  family="${current##*/}"
  register "${family%:*}"
}
deploy_service() {
  local service="$1" task="$2" state attempt
  aws ecs update-service --cluster "$CLUSTER" --service "$service" --task-definition "$task" --force-new-deployment > /dev/null
  aws ecs wait services-stable --cluster "$CLUSTER" --services "$service"
  # The waiter can return before ECS updates rolloutState.
  for ((attempt = 0; attempt < 12; attempt++)); do
    state="$(aws ecs describe-services --cluster "$CLUSTER" --services "$service" --query 'services[0]')"
    if jq -e --arg task "$task" '.taskDefinition == $task and .runningCount == .desiredCount and .runningCount > 0 and any(.deployments[]; .status == "PRIMARY" and .taskDefinition == $task and .rolloutState == "COMPLETED")' <<< "$state" > /dev/null; then
      return
    fi
    if ! jq -e --arg task "$task" '.taskDefinition == $task and any(.deployments[]; .status == "PRIMARY" and .taskDefinition == $task and .rolloutState == "IN_PROGRESS")' <<< "$state" > /dev/null; then
      break
    fi
    sleep 5
  done
  jq '{serviceName, taskDefinition, runningCount, desiredCount, deployments: [.deployments[] | {taskDefinition,status,rolloutState,rolloutStateReason}]}' <<< "$state" >&2
  return 1
}

app_task="$(register_service "$SERVICE")"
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
if [[ -n "${ADMIN_SERVICE:-}" ]]; then
  admin_task="$(register_service "$ADMIN_SERVICE")"
  deploy_service "$ADMIN_SERVICE" "$admin_task"
fi
deploy_service "$SERVICE" "$app_task"
curl --fail --silent --show-error --retry 3 --max-time 15 "${APP_URL%/}/api/health?probe=ready" |
  jq -e '.ok and .checks.database and .checks.storage'
register "$WORKER_FAMILY" > /dev/null
