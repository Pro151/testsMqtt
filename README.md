## Litmus UNS testing solution | tahoe-tests

[![pipeline status](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/badges/develop/pipeline.svg)](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/commits/develop)

## About

The main components/dependencies of this solution are:

- [x] Node.js
- [x] Cypress
- [x] Cucumber
- [x] Mocha
- [x] Testcontainers
- [x] Docker

Additional installations required on Windows:

- Visual Studio Community
- Visual Studio Build Tools
- Python

Additional installations required on Mac:

- Xcode
- Command Line Tools

> **Note:** Additional installations are required for successfully building the dependencies (kafkajs)

The solution supports:

- API, and UI/E2E testing with Cypress
- Integration tests with Testcontainers and Docker using Mocha

### Cypress & Cucumber:

Cypress with Cucumber BDD (Behavior-Driven Development) is an approach to software development that combines the Cypress testing framework with the Cucumber tool for writing and executing automated tests using natural language specifications, facilitating collaboration between stakeholders and development teams by expressing requirements in human-readable scenarios.

### Testcontainers:

Testcontainers is a Node.js library that provides lightweight, throwaway instances of Docker containers to facilitate integration testing. It uses Mocha as a runner and allows developers to easily create, manage, and dispose of containerized environments for various services (e.g., databases, message brokers) during testing, enabling reliable and reproducible testing environments without the need for complex setup or teardown procedures.

## Getting started

1. For Cypress & Cucumber:

- Make sure you create `.env` file in the project root directory. Add environment variables below with the proper values.

```
# .env
ENVIRONMENT=<static|dynamic>
TEST_URL="https://<ip>"
TEST_USERNAME="<username>"
TEST_PASSWORD="<password>"
KAFKA_URL="<hostname>:<port>"
KAFKA_USERNAME="<username>"
KAFKA_PASSWORD="<password>"
KAFKA_TOPIC="<topic-name>"
NODE_TLS_REJECT_UNAUTHORIZED=0
```

- If using VSCode, install the [Cucumber extension](https://marketplace.visualstudio.com/items?itemName=alexkrechik.cucumberautocomplete) and create `settings.json` file under `.vscode` directory with the following content:

```
{
    "cucumberautocomplete.steps": [
        "src/steps/**/*.js",
    ],
    "cucumberautocomplete.strictGherkinCompletion": true
}
```

2. For Testcontainers:

- Make sure you create `.env` file in the project root directory as follows:

```
$ cp ./docker/.env-template ./.env
```

## Docker environment

```
$ cp ./docker/.env-template ./.env
$ cd ./docker && docker compose up -d
```

## Usage

Installation and execution:

```
# to install dependencies
$ npm ci

# to run Cypress UI tests only
$ npm run test:ui

# to run Cypress API tests only
$ npm run test:api

# to run integration tests with Testcontainers
$ npm run tc:integration

# to run integration tests with Testcontainers using Docker container
$ npm run tc:integration:docker
```

### Integration tests with Testcontainers - single run with specific MQTT version

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
RUN: 'yes'
# optional
MQTT_REF: '<version>'
WEBUI_TAG: '<version>'
```

### Integration tests with Testcontainers on a static environment

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
ENVIRONMENT: 'static'
TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
CUSTOM_KEYCLOAK_PASSWORD: <kadmin_user_password>
```

### Cypress UI tests on a static environment

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
CYPRESS: 'yes'
TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
CUSTOM_KEYCLOAK_PASSWORD: <kadmin_user_password>
```

### Stress test with mqtt-stresser on a static environment

- Prerequisite: Create a new user, save the password. Assign publish and subscribe permission to all (#) topics in Litmus UNS
- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
STRESS: 'yes'
HOST: '<ip>'
USERNAME: '<username>'
PASSWORD: <password>
CLIENTS: <num_of_clients>
MSGS: <num_of_messages>
QOS: <0, 1 or 2>

# optional
RAMPUP_DELAY: '1s'
RAMPUP_SIZE: '10'
REQUEST_TIMEOUT: '20s'
GLOBAL_TIMEOUT: '300s'
```

## Code lint and format

```
$ npm run format:write
$ npm run lint:check
```

## Reporting

1. Console reporter

Available for the UI and API tests using Cypress.

2. [Testrail](https://litmusqa.testrail.io/index.php?/runs/overview/10) reporter

Available for both UI and API tests. Every test has it's own identifier in the title, for Testrail (#CXXXXXXX)

```
REPORT_TO_TESTRAIL=true
TESTRAIL_USERNAME=<username>@litmus.io
TESTRAIL_API_KEY="<api_key>"
```

3. Slack reporter

Available in the `#notification-tahoe` slack channel.

> **Note:** Configured in the CI pipelines only

Required environment variables:

```
SLACK_WEBHOOK="https://hooks.slack.com/services/xxx/xxx/xxx"
UPSTREAM_MSG=$CI_COMMIT_MESSAGE
UPSTREAM_COMMIT=$CI_COMMIT_SHA
UPSTREAM_REF=$CI_BUILD_REF_NAME
```

Trigger:

```
$ node ./lib/slack.js testcontainers
or
$ node ./lib/slack.js cypress
or
$ node ./lib/slack.js mqtt-stresser
```

## License

Copyright (c) Litmus Automation Inc.
