## Litmus UNS testing solution | tahoe-tests

[![CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml/badge.svg)](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)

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
- When creating branches, always create a new branch from `develop`, https://github.com/litmusautomation/tahoe-tests/branches
- Name your branch to include ticket number related to your task. If you are working on ticket number IDE-9999, your branch name should be IDE-9999-name-of-the-change-being-introduced
- When making commits, commit message should also include the ticket number

```
# Example
$ git checkout develop
$ git pull
$ git checkout -b IDE-9999-name-of-the-change-being-introduced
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
- [x] Before creating a PR, review your changes
- [x] Do not add changes to the PR which are not relevant to the task currently being worked on
- [x] Make sure that GitHub Actions workflows are passing and all jobs have succeeded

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

3. GitHub Actions CI/CD

### Automatic CI on Pull Requests

When you create a pull request or push to `develop`/`main` branches, the following tests run automatically in sequence:

1. **Lint** - ESLint code quality checks
2. **Integration Tests (Dynamic)** - Testcontainers-based integration tests
3. **Cypress Tests (Dynamic)** - UI/E2E tests with dynamically created containers

These tests must pass before merging.

### Manual Workflow Triggers

You can manually trigger workflows from the [Actions tab](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml) by clicking "Run workflow".

#### Integration tests with Testcontainers on a dynamic environment

- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
run_integration: 'yes'
```

Optional inputs:

```
# Override MQTT or WebUI versions (defaults to latest develop)
# Set via environment variables in your repository secrets:
# MQTT_REF: '<version>'
# WEBUI_TAG: '<version>'
```

#### Integration tests on a static environment

- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
environment: 'static'
```

Required repository secrets:

```
TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
CUSTOM_KEYCLOAK_PASSWORD: '<kadmin_user_password>'
```

#### LE - UNS integration tests on a static environment

- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
environment: 'integration'
```

Required repository secrets:

```
TEST_URL: 'https://<ip>'
LE_TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
CUSTOM_KEYCLOAK_PASSWORD: '<kadmin_user_password>'
```

#### Cypress UI tests on a static environment

- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
cypress: 'static'
```

Required repository secrets:

```
TEST_URL: 'https://<ip>'
TEST_PASSWORD: '<admin_user_password>'
```

#### Stress test with mqtt-stresser on a static environment

- Prerequisite: Create a new user, save the password. Assign publish and subscribe permission to all (#) topics in Litmus UNS
- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
stress: 'yes'
```

Required repository secrets:

```
MQTT_HOST: '<ip>'
MQTT_USERNAME: '<username>'
MQTT_PASSWORD: '<password>'
MQTT_CLIENTS: '<num_of_clients>'
MQTT_MSGS: '<num_of_messages>'
MQTT_QOS: '<0, 1 or 2>'
```

Optional (defaults provided):

```
RAMPUP_DELAY: '1s'
RAMPUP_SIZE: '10'
REQUEST_TIMEOUT: '20s'
GLOBAL_TIMEOUT: '300s'
```

#### MQTT Inflight Tests

- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
mqtt_inflight: 'yes'
```

**Test Robustness Features:**

The inflight message delivery test includes several robustness enhancements:

- **Duplicate Detection**: Automatically detects and reports duplicate message deliveries
- **Broker Connectivity Pre-Test**: Validates broker connection before starting the test
- **Graceful Shutdown**: Handles Ctrl+C (SIGINT) with proper cleanup and partial results
- **Enhanced CSV Reporting**:
  - Per-message tracking across all subscribers
  - Two CSV files generated:
    - `*_report.csv`: Detailed per-message status with duplicate detection
    - `*_summary.csv`: Subscriber-level summary (backward compatible)

All enhancements are automatic and require no additional configuration. The test will:

1. Validate broker connectivity before starting
2. Track all messages for duplicates during the test
3. Generate comprehensive reports with duplicate detection results

Required repository secrets:

```
MQTT_INFLIGHT_BROKER: '<broker_url>'
MQTT_INFLIGHT_TOPIC: '<topic>'
MQTT_INFLIGHT_USERNAME: '<username>'
MQTT_INFLIGHT_PASSWORD: '<password>'
MQTT_INFLIGHT_SESSION_EXPIRY: '<seconds>'
MQTT_INFLIGHT_PUBLISHERS: '<num>'
MQTT_INFLIGHT_SUBS: '<num>'
MQTT_INFLIGHT_MAX_INFLIGHT: '<num>'
MQTT_INFLIGHT_QOS: '<0, 1 or 2>'
MQTT_INFLIGHT_MESSAGES_PER_PUB: '<num>'
```

Optional (new protocol validation parameters):

```
MQTT_INFLIGHT_PROTOCOL_VERSION: '<3, 4, or 5>' (default: 5)
MQTT_INFLIGHT_VALIDATE_FEATURES: '<true or false>' (default: false)
```

**Protocol Versions:**

- `5`: MQTT v5 with session expiry interval and receive maximum properties
- `4`: MQTT v3.1.1 with cleanSession flag
- `3`: MQTT v3.1 (legacy)

**Feature Validation:**
When enabled, validates protocol-specific features such as:

- Session expiry configuration (v5 only)
- Receive maximum settings (v5 only)
- Persistent session behavior (both v5 and v3.1.1)
- Connection state tracking and error categorization

### Cross-Repository Integration Testing

The `test-integration-upstream-dynamic` job is automatically triggered when changes are pushed to the `tahoe-mqtt` repository. This ensures MQTT changes are validated against the full test suite.

**How it works:**

1. When `tahoe-mqtt` is built and pushed to `develop`/`main` or a tag is created
2. The tahoe-mqtt workflow sends a `repository_dispatch` event to tahoe-tests
3. The `test-integration-upstream-dynamic` job runs with the specific MQTT version being tested

**Manual trigger:**

- Navigate to [Actions > CI](https://github.com/litmusautomation/tahoe-tests/actions/workflows/ci.yml)
- Click "Run workflow"
- Set the following inputs:

```
upstream: 'true'
```

**Setup (for repository maintainers):**
To enable cross-repository triggers, configure the `TAHOE_TESTS_DISPATCH_TOKEN` secret in the tahoe-mqtt repository with a GitHub Personal Access Token that has `Actions: write` permission on tahoe-tests.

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

> **Note:** Configured in the GitHub Actions CI workflows only

Required repository secret:

```
SLACK_WEBHOOK="https://hooks.slack.com/services/xxx/xxx/xxx"
```

Optional environment variables (automatically set in upstream integration tests):

```
UPSTREAM_MSG=${{ github.event.head_commit.message }}
UPSTREAM_COMMIT=${{ github.sha }}
UPSTREAM_REF=${{ github.ref_name }}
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
