# tahoe-tests

## Getting started

```
# .env
TEST_URL=https://<ip>
TEST_USERNAME=uname
TEST_PASSWORD=pw
```

### Usage

This framework uses Cypress with Cucumber for both API and UI tests development.

```
$ npm ci
$ npm run test:ui

# or
$ npm run test:api
```

## Requirements

Scenarios:

- create an account
- grant permissions on topics
- send messages to mqtt
- receive message from mqtt
- check UNS structure is created
- setup Kafka integration
- send to mqtt
- receive messages from kafka

### Reporting

TBD
