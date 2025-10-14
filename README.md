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

#### MQTT Inflight Message Delivery Tests

The MQTT inflight message delivery test validates that the broker correctly queues and delivers messages to offline subscribers when they reconnect.

**Test Location:** `tests/integration/inflightMqtt.spec.js`

**How it works:**

1. Dynamically creates publisher and subscriber accounts with appropriate permissions
2. Subscribers connect and subscribe to a test topic
3. Subscribers disconnect (simulating offline clients)
4. Publishers send messages while subscribers are offline
5. Subscribers reconnect with persistent sessions
6. Test validates that all messages are delivered to all subscribers

**Features:**

- Protocol version support: MQTT v5 and v3.1.1
- Duplicate message detection with detailed tracking
- Broker connectivity pre-testing
- Automatic retry mechanism for missed messages
- Enhanced CSV reporting with per-message tracking
- Protocol-specific feature validation (session expiry, receive maximum)
- Connection state tracking and error monitoring

**Running the test:**
The inflight test runs as part of the integration test suite:

```bash
npm run tc:integration
```

**Reports:**
Test results are saved to:

- `reports/custom_report.csv` - Enhanced per-message delivery tracking
- `reports/custom_report_summary.csv` - Subscriber-level summary

**No secrets required:** The test uses dynamically created accounts, eliminating the need for hardcoded credentials.

#### MQTT Interoperability Tests

The MQTT interoperability test suite validates the broker's compliance with MQTT v3.1.1 and v5.0 protocols.

**Test Location:** `tests/integration/mqtt-interop.spec.js` and `tests/integration/mqtt-interop/`

**Test Coverage:** 51 comprehensive tests covering:

**MQTT v3.1.1 Protocol (13 tests):**
- Basic connectivity and keep-alive
- QoS 0, 1, 2 message delivery
- QoS downgrade scenarios (pub QoS > sub QoS)
- Clean and persistent sessions
- Topic wildcards (+, #, combined)
- Retained messages
- Will messages (LWT)
- Connection failure handling
- Subscribe/unsubscribe operations
- UTF-8 topic validation

**MQTT v5 Protocol (38 tests):**
- Session expiry intervals and session takeover
- User properties in CONNECT/PUBLISH
- Flow control (receiveMaximum, maximumPacketSize)
- Topic aliases (create, reuse, limits, per-connection scope)
- Subscription identifiers
- Retained messages (v5 enhancements)
- Will messages with delay
- Message expiry intervals
- Payload format indicator
- Subscribe options (noLocal, retainAsPublished, retainHandling)
- Request/Response pattern (responseTopic, correlationData)
- Shared subscriptions ($share load balancing)
- Offline message queueing
- Zero-length client ID (server-assigned)
- Server topic aliases
- Session takeover message gap (known limitation documented)
- Content type property
- Retain handling options (RH=0/1/2)
- Assigned client identifier
- Maximum packet size rejection
- Reason codes and strings
- Duplicate client ID handling
- Large payload handling (64KB, 256KB, binary)
- Clean start session management
- **ACL wildcard permissions** (security validation)
- **ACL publish authorization** (security validation)

**Running the tests:**
The MQTT interoperability tests run as part of the integration test suite:

```bash
npm run tc:integration
```

**Features:**
- Validates MQTT protocol compliance per OASIS spec
- Cross-referenced with broker implementation (tahoe-mqtt/comqtt)
- Security testing for ACL and authorization
- Edge case and error condition coverage
- Unique topic names per test (using timestamps)
- Proper test isolation and cleanup
- TestRail integration for tracking

**Test IDs:** C0000001-C0000071 (for TestRail reporting)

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
