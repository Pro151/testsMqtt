import tc, { Wait } from 'testcontainers';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const { GenericContainer } = tc;

const WEBUI_IMAGE =
  'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-webui';
const KEYCLOAK_IMAGE =
  'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-keycloak';
const MQTT_IMAGE = 'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-mqtt';
const DE_IMAGE = 'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-de';
const startUpTimeOut = 60000;

export async function redisContainer(network) {
  return new GenericContainer('redis:7.2.3-bookworm')
    .withName('redis')
    .withNetwork(network)
    .withNetworkAliases('redis')
    .withWaitStrategy(Wait.forLogMessage('Ready to accept connections tcp'))
    .withStartupTimeout(startUpTimeOut)
    .start();
}

export async function postgresContainer(network) {
  return new GenericContainer('postgres:16.1')
    .withName('postgres')
    .withNetwork(network)
    .withNetworkAliases('postgres')
    .withEnvironment({ POSTGRES_USER: process.env.POSTGRES_USER })
    .withEnvironment({ POSTGRES_PASSWORD: process.env.POSTGRES_PASSWORD })
    .withEnvironment({ KEYCLOAK_DB: process.env.KEYCLOAK_DB })
    .withEnvironment({ MQTT_DB: process.env.MQTT_DB })
    .withEnvironment({ MQTT_ADMIN_USER: process.env.MQTT_ADMIN_USER })
    .withEnvironment({ MQTT_ADMIN_PASSWORD: process.env.MQTT_ADMIN_PASSWORD })
    .withEnvironment({ MQTT_APP_USER: process.env.MQTT_APP_USER })
    .withEnvironment({ MQTT_APP_PASSWORD: process.env.MQTT_APP_PASSWORD })
    .withEnvironment({ MQTT_SCHEMA: process.env.MQTT_SCHEMA })
    .withEnvironment({ KEYCLOAK_USER: process.env.KEYCLOAK_USER })
    .withEnvironment({ KEYCLOAK_PASSWORD: process.env.KEYCLOAK_PASSWORD })
    .withEnvironment({ KEYCLOAK_SCHEMA: process.env.KEYCLOAK_SCHEMA })
    .withCopyFilesToContainer([
      {
        source: path.join(process.cwd(), 'docker', 'postgresql-init-db.sh'),
        target: '/docker-entrypoint-initdb.d/postgresql-init-db.sh'
      }
    ])
    .withHealthCheck({
      test: ['CMD-SHELL', 'pg_isready -U postgres'],
      interval: 5000,
      timeout: 5000,
      retries: 5,
      startPeriod: 1000
    })
    .withWaitStrategy(
      Wait.forAll([
        Wait.forHealthCheck(),
        Wait.forLogMessage('database system is ready to accept connections')
      ])
    )
    .withStartupTimeout(startUpTimeOut)
    .start();
}

export async function migrationContainer(network) {
  const image = `${MQTT_IMAGE}:${process.env.MQTT_TAG}`;
  const connection = `postgres://${process.env.MQTT_ADMIN_USER}:${process.env.MQTT_ADMIN_PASSWORD}@postgres:5432/${process.env.MQTT_DB}?search_path=${process.env.MQTT_SCHEMA}&sslmode=disable`;

  return new GenericContainer(image)
    .withName('migration')
    .withNetwork(network)
    .withNetworkAliases('migration')
    .withCommand(['admin', 'migrate', 'up'])
    .withEnvironment({ DB_URL: connection })
    .withStartupTimeout(startUpTimeOut)
    .start();
}

export async function keycloakContainer(network) {
  const image = `${KEYCLOAK_IMAGE}:${process.env.KEYCLOAK_TAG}`;
  return new GenericContainer(image)
    .withName('keycloak')
    .withNetwork(network)
    .withNetworkAliases('keycloak')
    .withCommand(['start', '--optimized', '--import-realm'])
    .withEnvironment({ KEYCLOAK_ADMIN: process.env.KEYCLOAK_ADMIN_USER })
    .withEnvironment({
      KEYCLOAK_ADMIN_PASSWORD: process.env.KEYCLOAK_ADMIN_PASSWORD
    })
    .withEnvironment({ KC_DB_SCHEMA: process.env.KEYCLOAK_SCHEMA })
    .withEnvironment({ KC_DB_USERNAME: process.env.KEYCLOAK_USER })
    .withEnvironment({ KC_DB_PASSWORD: process.env.KEYCLOAK_PASSWORD })
    .withEnvironment({ KC_DB_URL_PORT: 5432 })
    .withEnvironment({ KC_DB_URL_HOST: 'postgres' })
    .withEnvironment({ KC_DB_URL_DATABASE: process.env.KEYCLOAK_DB })
    .withWaitStrategy(Wait.forLogMessage('Profile prod activated'))
    .withStartupTimeout(startUpTimeOut)
    .start();
}

export async function mqttContainer(network) {
  const image = `${MQTT_IMAGE}:${process.env.MQTT_TAG}`;
  const connection = `postgres://${process.env.MQTT_ADMIN_USER}:${process.env.MQTT_ADMIN_PASSWORD}@postgres:5432/${process.env.MQTT_DB}?search_path=${process.env.MQTT_SCHEMA}&sslmode=disable`;

  return new GenericContainer(image)
    .withName('mqtt')
    .withNetwork(network)
    .withNetworkAliases('mqtt')
    .withCommand(['single', 'run'])
    .withEnvironment({ DB_URL: connection })
    .withEnvironment({ SSL_CERT_KEY: '/ssl/broker.key' })
    .withEnvironment({ SSL_CERT: '/ssl/broker.pem' })
    .withEnvironment({ SSL_CA_CHAIN: '/ssl/broker-ca-chain.pem' })
    .withEnvironment({ SSL_ENABLED: 'true' })
    .withEnvironment({ MQTT_API_CONFIG_ENABLE: 'false' })
    .withEnvironment({ REDIS_ENABLED: true })
    .withEnvironment({ REDIS_ADDR: 'redis:6379' })
    .withEnvironment({ KEYCLOAK_URL: 'http://keycloak:8080/auth' })
    .withEnvironment({ KEYCLOAK_REALM: 'standalone' })
    .withEnvironment({ UPGRADE_DIR: '/upgrade' })
    .withEnvironment({
      UPDATER_URL: `http://${process.env.VM_IP_ADDR}:9000/hook/ide-upgrade`
    })
    .withEnvironment({ UPDATER_KEY: `${process.env.UPDATER_KEY}` })
    .withEnvironment({ UPGRADE_LOG: '/var/log/ide/ide-upgrade.log' })
    .withEnvironment({ BUILD_VERSION: `${process.env.BUILD_VERSION}` })
    .withEnvironment({ BUILD_TIME: `${process.env.BUILD_TIME}` })
    .withCopyDirectoriesToContainer([
      {
        source: path.join(process.cwd(), 'docker', 'nginx-ssl'),
        target: '/ssl'
      }
    ])
    .withWaitStrategy(Wait.forLogMessage('route=/mqtt/gql'))
    .withExposedPorts(8882, 8883)
    .withStartupTimeout(startUpTimeOut)
    .start();
}

export async function deContainer(network) {
  const image = `${DE_IMAGE}:${process.env.DE_TAG}`;

  return new GenericContainer(image)
    .withName('de')
    .withNetwork(network)
    .withNetworkAliases('de')
    .withEnvironment({ KEYCLOAK_AUTH: 'true' })
    .withEnvironment({ KEYCLOAK_URL: 'http://keycloak:8080/auth' })
    .withWaitStrategy(
      Wait.forLogMessage('org.eclipse.jetty.server.Server: Started')
    )
    .withStartupTimeout(startUpTimeOut)
    .start();
}

export async function uiContainer(network) {
  const image = `${WEBUI_IMAGE}:${process.env.WEBUI_TAG}`;

  return new GenericContainer(image)
    .withName('ui')
    .withNetwork(network)
    .withNetworkAliases('ui')
    .withEnvironment({ KEYCLOAK_SERVER: 'http://keycloak:8080' })
    .withEnvironment({ MQTT_API_SERVER: 'http://mqtt:8080' })
    .withEnvironment({ MQTT_WS_SERVER: 'http://mqtt:1882' })
    .withEnvironment({ RUN_IN_DOCKER_COMPOSE: 'true' })
    .withEnvironment({ DE_SERVER: 'http://de:8080' })
    .withExposedPorts(80, 443)
    .withCopyDirectoriesToContainer([
      {
        source: path.join(process.cwd(), 'docker', 'nginx-ssl'),
        target: '/etc/nginx/ssl'
      }
    ])
    .withWaitStrategy(
      Wait.forSuccessfulCommand(
        'wget https://localhost/auth --no-check-certificate --server-response -O/dev/null'
      )
    )
    .withStartupTimeout(startUpTimeOut)
    .start();
}
