#!/usr/bin/env bash
set -euo pipefail
# Task configuration stays in Terraform. This step changes only image digests.
register() {
  aws ecs describe-task-definition --task-definition "$1" --query taskDefinition > /tmp/task-definition.json
  jq --arg image "$IMAGE" 'del(.taskDefinitionArn,.revision,.status,.requiresAttributes,.compatibilities,.registeredAt,.registeredBy,.deregisteredAt) | .containerDefinitions[0].image=$image' /tmp/task-definition.json > /tmp/task-input.json
  aws ecs register-task-definition --cli-input-json file:///tmp/task-input.json --query taskDefinition.taskDefinitionArn --output text
}
app_family="$(aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" --query 'services[0].taskDefinition' --output text)"
app_task="$(register "$app_family")"
register "$WORKER_FAMILY" > /dev/null
migration="$(aws ecs run-task --cluster "$CLUSTER" --task-definition "$app_task" --launch-type FARGATE --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$SECURITY_GROUP],assignPublicIp=DISABLED}" --overrides '{"containerOverrides":[{"name":"app","command":["sh","-c","node scripts/migrate-postgres.mjs && node scripts/provision-operations.mjs && node scripts/backfill-embeddings.mjs"]}]}' --query 'tasks[0].taskArn' --output text)"
if [[ "$migration" == None || -z "$migration" ]]; then exit 1; fi
aws ecs wait tasks-stopped --cluster "$CLUSTER" --tasks "$migration"
exit_code="$(aws ecs describe-tasks --cluster "$CLUSTER" --tasks "$migration" --query 'tasks[0].containers[0].exitCode' --output text)"
[[ "$exit_code" == 0 ]]
aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --task-definition "$app_task" --force-new-deployment > /dev/null
aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
