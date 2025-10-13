/* eslint-disable no-console */

import * as fs from 'fs';
import tar from 'tar-fs';
import path from 'path';
import { exec } from 'child_process';
import tc, { Network, Wait } from 'testcontainers';
import log, { formatter as f } from '../../../lib/log.js';
import { halt } from '../../../common/helper.js';

import { changeInitialPassword } from '../handlers/keycloak.js';

const { GenericContainer } = tc;

const WEBUI_IMAGE =
  'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-webui';
const KEYCLOAK_IMAGE =
  'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-keycloak';
const MQTT_IMAGE =
  process.env.MQTT_IMAGE ||
  'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-mqtt';
const DE_IMAGE = 'us-east1-docker.pkg.dev/litmus-public/tahoe-dev/tahoe-de';
const startUpTimeOut = 60000;

export class Environment {
  constructor() {
    this.url = null;
    this.errors = ['WARNING: DATA RACE', 'panic', 'runtime error'];
    this.host = null;
    this.environment = process.env.ENVIRONMENT || 'dynamic';
    this.network = null;
    this.mqttPort = null;
    this.uiPort = null;
    this.writers = [];
    this.logStreams = [];
    this.detected = null;
    this.containers = [];
    this.summary = {
      times: 0,
      tests: []
    };
  }

  init = async function () {
    if (this.environment.toLowerCase() !== 'static') {
      this.network = await new Network().start();

      this.containers.push(await this._redisContainer(this.network));
      this.containers.push(await this._postgresContainer(this.network));
      const mqttmigrate = await this._migrationContainer(this.network);
      this.containers.push(mqttmigrate);
      await this._streamLogs(mqttmigrate);

      this.containers.push(await this._keycloakContainer(this.network));
      this.containers.push(await this._deContainer(this.network));
      this.containers.push(await this._zookeeperContainer(this.network));
      this.containers.push(await this._kafkaContainer(this.network));
      await this._listDockerContainers();
      const mqtt = await this._mqttContainer(this.network);
      this.containers.push(mqtt);
      await this._listDockerContainers();
      const ui = await this._uiContainer(this.network);
      this.containers.push(ui);
      await this._listDockerContainers();
      await halt(20);

      this.mqttPort = mqtt.getMappedPort(1882);
      this.uiPort = ui.getMappedPort(443);
      this.host = process.env.CI_PIPELINE_SOURCE ? 'docker' : 'localhost';

      this.url =
        process.env.ISDOCKER === 'true'
          ? `https://host.docker.internal:${this.uiPort}`
          : `https://${this.host}:${this.uiPort}`;

      await this._streamLogs(mqtt);
    } else {
      this.url = process.env.TEST_URL;
    }

    await changeInitialPassword(this.url).catch((err) => {
      throw new Error(err);
    });
    return this.network;
  };

  tearDown = async function () {
    if (this.environment.toLowerCase() !== 'static') {
      const cleanup = async () => {
        console.log('Stopping Docker containers...');
        for (const container of this.containers) {
          try {
            await Promise.race([
              container.stop({ timeout: 0 }),
              new Promise((_, reject) =>
                setTimeout(
                  () => reject(new Error('Container force stop timeout')),
                  10000
                )
              )
            ]);
            console.log(`Stopped container: ${container.getName()}`);
          } catch (err) {
            console.error(
              `Failed to stop container ${container.getName()}: ${err.message}`
            );
          }
        }

        if (this.network) {
          try {
            await Promise.race([
              this.network.stop(),
              new Promise((_, reject) =>
                setTimeout(
                  () => reject(new Error('Network stop timeout')),
                  10000
                )
              )
            ]);
            console.log('Network stopped successfully');
          } catch (err) {
            console.error(`Failed to stop network: ${err.message}`);
          }
        }

        console.log('Cleaning up log streams...');
        for (const logStream of this.logStreams) {
          try {
            logStream.removeAllListeners();
            logStream.destroy();
            console.log('Log stream cleaned and destroyed');
          } catch (err) {
            console.error('Error cleaning log stream:', err.message);
          }
        }

        console.log('Closing all writer streams...');
        const writerClosePromises = this.writers.map((writer, index) => {
          return Promise.race([
            new Promise((resolve, reject) => {
              writer.end(() => {
                console.log(`Writer ${index + 1} closed successfully`);
                resolve();
              });
              writer.on('error', (err) => {
                console.error(`Error closing writer ${index + 1}:`, err);
                reject(err);
              });
            }),
            new Promise((_, reject) =>
              setTimeout(
                () => reject(new Error(`Writer ${index + 1} close timeout`)),
                30000
              )
            )
          ]).catch((err) => {
            console.warn(`Writer ${index + 1} close warning:`, err.message);
            writer.destroy();
          });
        });

        await Promise.all(writerClosePromises).catch((err) => {
          console.error('Some writers failed to close:', err);
        });

        if (this.summary.times > 0) {
          const errorMessage = `Critical errors detected '${
            this.summary.times
          }' time(s) during execution of the following tests:
[${this.summary.tests.join(', ')}]`;
          console.error('\n' + '='.repeat(80));
          console.error('CRITICAL ERRORS DETECTED:');
          console.error(errorMessage);
          console.error('='.repeat(80) + '\n');
          process.exitCode = 1;
        }

        console.log('TearDown completed successfully');
      };

      try {
        await Promise.race([
          cleanup(),
          new Promise((resolve) =>
            setTimeout(() => {
              console.error(
                'TearDown timeout (3 min) - forcing completion to allow test results to be written'
              );
              setTimeout(() => {
                console.error(
                  'Force exiting process after grace period to prevent indefinite hanging'
                );
                process.exit(process.exitCode || 0);
              }, 30000);
              resolve();
            }, 180000)
          )
        ]);
      } catch (err) {
        console.error('TearDown error:', err);
        process.exitCode = 1;
      }
    }
  };

  updateSummary = function (title) {
    if (this.detected > 0) {
      this.summary.tests.push(title);
    }
  };

  getMqttUrl() {
    if (this.environment.toLowerCase() !== 'static') {
      return process.env.ISDOCKER === 'true'
        ? `ws://host.docker.internal:${this.mqttPort}`
        : `ws://${this.host}:${this.mqttPort}`;
    } else {
      const parts = process.env.TEST_URL.split(':');
      return `ws://${parts[1].replace('//', '')}:1882`;
    }
  }

  _listDockerContainers = async function () {
    return new Promise((resolve, reject) => {
      exec('docker ps -a', (error, stdout, stderr) => {
        if (error) {
          reject(error);
          return;
        }
        if (stderr) {
          reject(stderr);
          return;
        }
        const lines = stdout.trim().split('\n');
        const containers = lines.slice(1).map((line) => {
          const parts = line.trim().split(/\s{2,}/);
          if (parts[5] === 'migration' || parts[5] === 'cypress') {
            parts[6] = parts[5];
            parts[5] = 'N/A';
          }
          return {
            /* eslint-disable camelcase */
            id_name: `${parts[0]}: ${parts[6]}`,
            status: parts[4],
            image: parts[1],
            ports: parts[5]
          };
        });
        resolve(console.table(containers));
      });
    });
  };

  _evalMQTTImageVersion() {
    const isTagPipeline = process.env.TYPE === 'tag';
    return isTagPipeline
      ? process.env.UPSTREAM_REF
      : process.env.MQTT_REF || 'develop';
  }

  _streamLogs = async function (container) {
    const containerName = container.getName();
    const writer = fs.createWriteStream(`./reports/${containerName}.log`);
    this.writers.push(writer);

    const logStream = await container.logs();
    this.logStreams.push(logStream);

    logStream
      .on('data', (line) => {
        writer.write(line);
        if (this.errors.some((err) => line.includes(err)) === true) {
          this.detected++;
          this.summary.times++;
        }
      })
      .on('err', (line) => console.error(line));
  };

  _extractTarStreamToDest = async function (tarStream, dest) {
    await new Promise((resolve) => {
      const destination = tar.extract(dest);
      tarStream.pipe(destination);
      destination.on('finish', resolve);
    });
  };

  _redisContainer = async function (network) {
    return new GenericContainer('redis:7.2.3-bookworm')
      .withName('redis')
      .withNetwork(network)
      .withNetworkAliases('redis')
      .withWaitStrategy(Wait.forLogMessage('Ready to accept connections tcp'))
      .withStartupTimeout(startUpTimeOut)
      .start();
  };

  _postgresContainer = async function (network) {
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
        interval: 2000,
        timeout: 11000,
        retries: 5,
        startPeriod: 3000
      })
      .withWaitStrategy(
        Wait.forAll([
          Wait.forHealthCheck(),
          Wait.forLogMessage('database system is ready to accept connections')
        ])
      )
      .withStartupTimeout(startUpTimeOut)
      .start();
  };

  _migrationContainer = async function (network) {
    const image = process.env.MQTT_IMAGE
      ? process.env.MQTT_IMAGE
      : `${MQTT_IMAGE}:${this._evalMQTTImageVersion()}`;
    const connection = `postgres://${process.env.MQTT_ADMIN_USER}:${process.env.MQTT_ADMIN_PASSWORD}@postgres:5432/${process.env.MQTT_DB}?search_path=${process.env.MQTT_SCHEMA}&sslmode=disable`;
    log.debug(f(connection));

    return new GenericContainer(image)
      .withName('migration')
      .withNetwork(network)
      .withNetworkAliases('migration')
      .withCommand(['admin', 'migrate', 'up'])
      .withEnvironment({ DB_URL: connection })
      .withEnvironment({ REDIS_ADDR: 'redis:6379' })
      .withStartupTimeout(startUpTimeOut)
      .start();
  };

  _keycloakContainer = async function (network) {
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
  };

  _mqttContainer = async function (network) {
    const image = process.env.MQTT_IMAGE
      ? process.env.MQTT_IMAGE
      : `${MQTT_IMAGE}:${this._evalMQTTImageVersion()}`;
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
      .withWaitStrategy(Wait.forLogMessage('starting rest transport'))
      .withExposedPorts(1882)
      .withStartupTimeout(startUpTimeOut * 2)
      .start();
  };

  _deContainer = async function (network) {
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
  };

  _uiContainer = async function (network) {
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
      .withWaitStrategy(Wait.forLogMessage('start worker process'))
      .withStartupTimeout(startUpTimeOut * 2)
      .start();
  };

  runCypressContainer = async function (network) {
    const image = 'almeidh/ide:cypress';

    const cyContainer = await new GenericContainer(image)
      .withName('cypress')
      .withNetwork(network)
      .withNetworkAliases('cypress')
      .withCopyDirectoriesToContainer([
        {
          source: path.join(process.cwd()),
          target: '/tahoe-tests'
        }
      ])
      .withStartupTimeout(startUpTimeOut * 2)
      .withCommand(['sleep', 'infinity'])
      .start();

    await cyContainer.exec(['npm', 'run', 'delete:modules']);
    log.info(f('Installing Cypress dependencies'));
    await cyContainer.exec(['npm', 'ci']);
    log.info(
      f(
        'Cypress has started. Tests are executed in the background. Please wait..'
      )
    );

    /* eslint-disable no-unused-vars */
    const { output, exitCode } = await cyContainer.exec([
      'npm',
      'run',
      'test:ui'
    ]);
    console.log(output);
    log.info(f('Getting reports..'));

    const cyStopped = await cyContainer.stop({ remove: false });

    let tarArchiveStreamScreenshots;
    try {
      tarArchiveStreamScreenshots = await cyStopped.copyArchiveFromContainer(
        '/tahoe-tests/cypress/screenshots'
      );
    } catch (error) {
      log.info(f('No screenshots found (expected when all tests pass)'));
      tarArchiveStreamScreenshots = null;
    }

    const tarArchiveStreamReports = await cyStopped.copyArchiveFromContainer(
      '/tahoe-tests/reports'
    );
    log.info(f('Reports collected. Exracting..'));

    if (tarArchiveStreamScreenshots) {
      await this._extractTarStreamToDest(
        tarArchiveStreamScreenshots,
        path.join(process.cwd(), 'reports', 'cy-dynamic', 'screenshots')
      );
    }
    await this._extractTarStreamToDest(
      tarArchiveStreamReports,
      path.join(process.cwd(), 'reports', 'cy-dynamic')
    );
    log.info(f('Saved'));

    return exitCode;
  };

  _zookeeperContainer = async function (network) {
    const image = 'confluentinc/cp-zookeeper:7.6.1';

    return new GenericContainer(image)
      .withName('zookeeper')
      .withNetwork(network)
      .withNetworkAliases('zookeeper')
      .withEnvironment({ ZOOKEEPER_CLIENT_PORT: 2181 })
      .withEnvironment({ ZOOKEEPER_TICK_TIME: 2000 })
      .withWaitStrategy(Wait.forLogMessage('ZooKeeper audit is disabled'))
      .withStartupTimeout(startUpTimeOut)
      .start();
  };

  _kafkaContainer = async function (network) {
    const image = 'confluentinc/cp-kafka:7.6.1';

    return new GenericContainer(image)
      .withName('kafka')
      .withNetwork(network)
      .withNetworkAliases('kafka')
      .withCopyContentToContainer([
        {
          content: `
          KafkaServer {
            org.apache.kafka.common.security.plain.PlainLoginModule required
            username="kafka"
            password="secret"
            user_kafka="secret";
          };
          `,
          target: '/etc/kafka/configs/kafka_server_jaas.conf'
        }
      ])
      .withEnvironment({ KAFKA_BROKER_ID: 1 })
      .withEnvironment({ KAFKA_ZOOKEEPER_CONNECT: 'zookeeper:2181' })
      .withEnvironment({ KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1 })
      .withEnvironment({ ZOOKEEPER_SASL_ENABLED: 'false' })
      .withEnvironment({
        KAFKA_ADVERTISED_LISTENERS:
          'PLAINTEXT://kafka:9092,SASL_PLAINTEXT://kafka:9093'
      })
      .withEnvironment({
        KAFKA_LISTENER_SECURITY_PROTOCOL_MAP:
          'PLAINTEXT:PLAINTEXT,SASL_PLAINTEXT:SASL_PLAINTEXT'
      })
      .withEnvironment({
        KAFKA_SECURITY_INTER_BROKER_PROTOCOL: 'SASL_PLAINTEXT'
      })
      .withEnvironment({ KAFKA_SASL_MECHANISM_INTER_BROKER_PROTOCOL: 'PLAIN' })
      .withEnvironment({ KAFKA_SASL_ENABLED_MECHANISMS: 'PLAIN' })
      .withEnvironment({
        KAFKA_OPTS:
          '-Djava.security.auth.login.config=/etc/kafka/configs/kafka_server_jaas.conf'
      })
      .withWaitStrategy(Wait.forLogMessage('[KafkaServer id=1] started'))
      .withExposedPorts(9092, 9093)
      .withStartupTimeout(startUpTimeOut * 2)
      .start();
  };
}
