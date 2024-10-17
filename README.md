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

## Git

- `develop` is the main, protected branch
- When creating branches, always create a new branch from `develop`, https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/branches/new
- Name your branch to include ticket number related to your task. If you are working on ticket number IDE-9999, your branch name should be IDE-9999-name-of-the-change-being-introduced
- When making commits, commit message should also include the ticket number

```
# Example
$ git checkout develop
$ git pull
$ git checkout IDE-9999-name-of-the-change-being-introduced
# Make some changes
$ git add .
$ git commit -m "IDE-9999 Updating README.md + other changes"
$ git push
```

### Git - important

- [x] Make sure your feature branch is usually up to date with `develop` branch

```
# feature branch already checked out - IDE-9999-name-of-the-change-being-introduced
$ git pull origin develop
$ git push
```

- [x] Make sure you commit more often to your feature branch
- [x] Before creating an MR, review your changes
- [x] Do not add changes to the MR which are not relevant to the task currently being worked on
- [x] Make sure that pipelines are green and all jobs have status passed

### Cypress & Cucumber:

Cypress with Cucumber BDD (Behavior-Driven Development) is an approach to software development that combines the Cypress testing framework with the Cucumber tool for writing and executing automated tests using natural language specifications, facilitating collaboration between stakeholders and development teams by expressing requirements in human-readable scenarios.

### Testcontainers:

Testcontainers is a Node.js library that provides lightweight, throwaway instances of Docker containers to facilitate integration testing. It uses Mocha as a runner and allows developers to easily create, manage, and dispose of containerized environments for various services (e.g., databases, message brokers) during testing, enabling reliable and reproducible testing environments without the need for complex setup or teardown procedures.

## Getting started

1. Creating .env files:

```
$ cp ./docker/.env-template ./docker/.env
$ cp ./docker/.env-template ./.env
```

- Make sure you now have `.env` file in the project root, and the docker directory
- Append below environment variables to your root `.env` file with the proper values

```
# .env
ENVIRONMENT=<static|dynamic>
TEST_URL="https://<ip>"
TEST_USERNAME="<username>"
TEST_PASSWORD="<password>"
# CUSTOM_KEYCLOAK_PASSWORD="<keycloak_password_from_secret>" # used only when testing remote static environment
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

2. Testcontainers:

- Testcontainers will read environment variables from the root `.env` file
- When executing tests with testcontainers, make sure you don't have existing UNS environment deployed in Docker

## Docker environment

```
$ cd ./docker && docker compose up -d
```

## Test usage

Installation and execution:

```
# to install dependencies
$ npm ci

# to run Cypress UI tests only
$ npm run test:ui

# to run Cypress API tests only (outdated)
$ npm run test:api

# to run integration/api tests with Testcontainers
$ npm run tc:integration

# to run integration tests with Testcontainers using a Docker container
$ npm run tc:integration:docker
```

3. Pipelines and CI

### Integration tests with Testcontainers on a dynamic environment with optional MQTT version

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
RUN: 'yes'
# optional
MQTT_REF: '<version>'
WEBUI_TAG: '<version>'
```

### Integration tests on a static environment

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
ENVIRONMENT: 'static'
TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
CUSTOM_KEYCLOAK_PASSWORD: <kadmin_user_password>
```

### LE - UNS integration tests on a static environment

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
ENVIRONMENT: 'integration'
TEST_URL: 'https://<ip>'
LE_TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
CUSTOM_KEYCLOAK_PASSWORD: <kadmin_user_password>
```

### Cypress UI tests with Testcontainers on a dynamic environment

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
CYPRESS: 'dynamic'
# optional
MQTT_REF: '<version>'
WEBUI_TAG: '<version>'
```

### Cypress UI tests on a static environment

- Create a new pipeline [here](https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/pipelines/new)
- Set the following environment variables and click 'Run pipeline'

```
# required
CYPRESS: 'static'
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
# optional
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
