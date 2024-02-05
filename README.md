# tahoe-tests

## Getting started

Make sure you create .env file in the project root directory. Add environment variables below with proper values.

```
# .env
TEST_URL="https://<ip>"
TEST_USERNAME="<username>"
TEST_PASSWORD="<password>"
KAFKA_URL="<hostname>:<port>"
KAFKA_USERNAME="<username>"
KAFKA_PASSWORD="<password>"
KAFKA_TOPIC="<topic-name>"
```

## Usage

This framework uses Cypress with Cucumber for both API and UI tests development.

```
$ npm ci

# to run all API and UI tests
$ npm test

# or
$ npm run test:ui

# or
$ npm run test:api
```

## Requirements

Scenarios:

- [x] create an account
- [x] setup Kafka integration
- [x] grant permissions on topics
- [x] send messages to mqtt
- [x] receive message from mqtt
- [x] check UNS structure is created
- [x] receive messages from kafka

### Reporting

- [x] Console reporter
- [] Slack reporter
- [] Testrail reporter
