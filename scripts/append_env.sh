#!/bin/bash

ENV_FILE=".env"
SELECTED_VARS=("NODE_TLS_REJECT_UNAUTHORIZED" "ENVIRONMENT" "TEST_URL" "TEST_USERNAME" "TEST_PASSWORD" "KAFKA_URL" "KAFKA_USERNAME" "KAFKA_PASSWORD" "KAFKA_TOPIC")

# Loop through all system environment variables
for var in "${SELECTED_VARS[@]}"; do
  # Check if the variable is already in the .env file
  if ! grep -q "^$var=" "$ENV_FILE"; then
    # Append the system environment variable to the .env file
    echo "$var=$(printenv $var)" >> "$ENV_FILE"
  fi
done

echo "System environment variables appended to .env file."
