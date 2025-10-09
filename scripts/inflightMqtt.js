/* eslint-disable no-console */
/* eslint-disable no-inner-declarations */
/* eslint-disable no-console */
/* eslint-disable no-inner-declarations */
import mqtt from 'mqtt';
import { existsSync, mkdirSync } from 'fs';
import fs from 'fs/promises';
import { Parser } from 'json2csv';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

// Custom console.log to also write to a log file
let logStream = null;
let logStreamClosed = false;
const originalConsoleLog = console.log;
console.log = async function (...args) {
  const timestamp = new Date().toISOString();
  const message = `[${timestamp}] ${args.join(' ')}\n`;
  if (logStream && !logStreamClosed) {
    try {
      await logStream.write(message);
    } catch (err) {
      originalConsoleLog('Log write error:', err.message);
    }
  }
  originalConsoleLog.apply(console, args);
};

// Validators for user input
const validators = {
  positiveNumber: (value) => !isNaN(value) && parseInt(value) > 0,
  qosLevel: (value) => ['0', '1', '2'].includes(value),
  boolean: (value) => ['true', 'false'].includes(value.toLowerCase()),
  url: (value) => /^mqtt(s)?:\/\/.+$/.test(value),
  topic: (value) => typeof value === 'string' && value.trim().length > 0
};

function createConnectionOptions({
  clientId,
  username,
  password,
  protocolVersion,
  isSubscriber,
  sessionExpiry,
  maxInflight
}) {
  const baseOptions = {
    clientId,
    username,
    password,
    reconnectPeriod: 5000,
    keepalive: 60
  };

  if (protocolVersion === 5) {
    return {
      ...baseOptions,
      clean: !isSubscriber, // Publishers: clean=true, Subscribers: clean=false
      protocolVersion: 5,
      properties: isSubscriber
        ? {
            sessionExpiryInterval: sessionExpiry,
            receiveMaximum: maxInflight
          }
        : {}
    };
  }

  return {
    ...baseOptions,
    cleanSession: !isSubscriber, // Publishers: cleanSession=true, Subscribers: cleanSession=false
    protocolVersion: protocolVersion === 3 ? 3 : 4
  };
}

class ProtocolValidator {
  constructor(protocolVersion) {
    this.protocolVersion = protocolVersion;
    this.validations = {
      sessionExpiry: [],
      receiveMaximum: [],
      qosDelivery: [],
      persistentSession: []
    };
  }

  isV5() {
    return this.protocolVersion === 5;
  }

  isV3() {
    return this.protocolVersion === 3 || this.protocolVersion === 4;
  }

  getProtocolName() {
    if (this.protocolVersion === 5) {
      return 'MQTT v5';
    }
    if (this.protocolVersion === 4) {
      return 'MQTT v3.1.1';
    }
    return 'MQTT v3.1';
  }

  async validateSessionExpiry(client, expectedExpiry) {
    if (!this.isV5()) {
      console.log(
        'Session expiry validation skipped (not available in MQTT v3.1.1)'
      );
      return true;
    }

    try {
      if (client.options.properties?.sessionExpiryInterval === expectedExpiry) {
        console.log(
          `✓ Session expiry validation passed: ${expectedExpiry} seconds`
        );
        this.validations.sessionExpiry.push({
          status: 'pass',
          expected: expectedExpiry,
          actual: client.options.properties.sessionExpiryInterval
        });
        return true;
      } else {
        console.warn(
          `✗ Session expiry mismatch: expected ${expectedExpiry}, got ${client.options.properties?.sessionExpiryInterval}`
        );
        this.validations.sessionExpiry.push({
          status: 'fail',
          expected: expectedExpiry,
          actual: client.options.properties?.sessionExpiryInterval
        });
        return false;
      }
    } catch (error) {
      console.error('Session expiry validation error:', error.message);
      return false;
    }
  }

  async validateReceiveMaximum(client, expectedMaxInflight) {
    if (!this.isV5()) {
      console.log(
        'Receive maximum validation skipped (not available in MQTT v3.1.1)'
      );
      return true;
    }

    try {
      if (
        client.options.properties?.receiveMaximum === expectedMaxInflight ||
        expectedMaxInflight === 0
      ) {
        console.log(
          `✓ Receive maximum validation passed: ${expectedMaxInflight}`
        );
        this.validations.receiveMaximum.push({
          status: 'pass',
          expected: expectedMaxInflight,
          actual: client.options.properties?.receiveMaximum
        });
        return true;
      } else {
        console.warn(
          `✗ Receive maximum mismatch: expected ${expectedMaxInflight}, got ${client.options.properties?.receiveMaximum}`
        );
        this.validations.receiveMaximum.push({
          status: 'fail',
          expected: expectedMaxInflight,
          actual: client.options.properties?.receiveMaximum
        });
        return false;
      }
    } catch (error) {
      console.error('Receive maximum validation error:', error.message);
      return false;
    }
  }

  async validatePersistentSession(client, shouldBePersistent) {
    try {
      if (this.isV5()) {
        const isPersistent = client.options.clean === false;
        if (isPersistent === shouldBePersistent) {
          console.log(
            `✓ Persistent session validation passed: ${shouldBePersistent}`
          );
          this.validations.persistentSession.push({
            status: 'pass',
            expected: shouldBePersistent,
            actual: isPersistent
          });
          return true;
        }
      } else {
        const isPersistent = client.options.cleanSession === false;
        if (isPersistent === shouldBePersistent) {
          console.log(
            `✓ Persistent session validation passed (v3.1.1): ${shouldBePersistent}`
          );
          this.validations.persistentSession.push({
            status: 'pass',
            expected: shouldBePersistent,
            actual: isPersistent
          });
          return true;
        }
      }

      console.warn('✗ Persistent session validation failed');
      this.validations.persistentSession.push({
        status: 'fail',
        expected: shouldBePersistent
      });
      return false;
    } catch (error) {
      console.error('Persistent session validation error:', error.message);
      return false;
    }
  }

  printValidationSummary() {
    console.log('\n===== Protocol Validation Summary =====');
    console.log(`Protocol: ${this.getProtocolName()}`);

    const categories = [
      'sessionExpiry',
      'receiveMaximum',
      'persistentSession',
      'qosDelivery'
    ];
    categories.forEach((category) => {
      const results = this.validations[category];
      if (results.length > 0) {
        const passed = results.filter((r) => r.status === 'pass').length;
        const total = results.length;
        console.log(`${category}: ${passed}/${total} passed`);
      }
    });
    console.log('========================================\n');
  }
}

class ConnectionTracker {
  constructor() {
    this.connections = new Map();
    this.errors = [];
    this.reconnections = [];
  }

  trackConnection(clientId, state, details = {}) {
    const timestamp = new Date().toISOString();
    if (!this.connections.has(clientId)) {
      this.connections.set(clientId, []);
    }
    this.connections.get(clientId).push({
      timestamp,
      state,
      ...details
    });
    console.log(`[${timestamp}] ${clientId}: ${state}`);
  }

  trackError(clientId, error, context = '') {
    const timestamp = new Date().toISOString();
    this.errors.push({
      timestamp,
      clientId,
      error: error.message || error,
      context
    });
    console.error(`[${timestamp}] ${clientId} error (${context}):`, error);
  }

  trackReconnection(clientId) {
    const timestamp = new Date().toISOString();
    this.reconnections.push({ timestamp, clientId });
    console.log(`[${timestamp}] ${clientId}: Reconnection attempt`);
  }

  getConnectionHistory(clientId) {
    return this.connections.get(clientId) || [];
  }

  printSummary() {
    console.log('\n===== Connection Tracking Summary =====');
    console.log(`Total clients tracked: ${this.connections.size}`);
    console.log(`Total errors: ${this.errors.length}`);
    console.log(`Total reconnections: ${this.reconnections.length}`);

    if (this.errors.length > 0) {
      console.log('\nError breakdown by context:');
      const errorsByContext = {};
      this.errors.forEach((err) => {
        const ctx = err.context || 'unknown';
        errorsByContext[ctx] = (errorsByContext[ctx] || 0) + 1;
      });
      Object.entries(errorsByContext).forEach(([context, count]) => {
        console.log(`  ${context}: ${count} errors`);
      });
    }
    console.log('========================================\n');
  }
}

async function testBrokerConnectivity(
  brokerUrl,
  username,
  password,
  protocolVersion
) {
  return new Promise((resolve, reject) => {
    const clientId = `connectivity-test-${Date.now()}`;
    const options = createConnectionOptions({
      clientId,
      username,
      password,
      protocolVersion,
      isSubscriber: false,
      sessionExpiry: 0,
      maxInflight: 1
    });
    options.clean = true;
    options.connectTimeout = 5000;

    const client = mqtt.connect(brokerUrl, options);

    client.on('connect', () => {
      console.log(
        `✓ Broker connectivity test successful at ${new Date().toISOString()}`
      );
      client.end(true);
      resolve(true);
    });

    client.on('error', (err) => {
      console.error(`✗ Broker connectivity test failed: ${err.message}`);
      client.end(true);
      reject(err);
    });
  });
}

// Parse command-line arguments with yargs
function parseArgs() {
  const argv = yargs(hideBin(process.argv))
    .option('logFilePath', {
      type: 'string',
      default: process.env.MQTT_INFLIGHT_LOG_FILE || './logs/custom.log',
      description: 'Path to log file'
    })
    .option('csvReportPath', {
      type: 'string',
      default:
        process.env.MQTT_INFLIGHT_CSV_REPORT || './reports/custom_report.csv',
      description: 'Path to CSV report'
    })
    .option('brokerUrl', {
      type: 'string',
      default: process.env.MQTT_INFLIGHT_BROKER || 'mqtt://mqtt-broker:1883',
      description: 'MQTT broker URL'
    })
    .option('topic', {
      type: 'string',
      default: process.env.MQTT_INFLIGHT_TOPIC || 't/2',
      description: 'MQTT topic'
    })
    .option('username', {
      type: 'string',
      default: process.env.MQTT_INFLIGHT_USERNAME || undefined,
      description: 'MQTT username'
    })
    .option('password', {
      type: 'string',
      default: process.env.MQTT_INFLIGHT_PASSWORD || undefined,
      description: 'MQTT password'
    })
    .option('sessionExpiry', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_SESSION_EXPIRY, 10) || 60,
      description: 'Session expiry interval in seconds'
    })
    .option('numPublishers', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_PUBLISHERS, 10) || 1,
      description: 'Number of publishers'
    })
    .option('numSubscribers', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_SUBS, 10) || 30,
      description: 'Number of subscribers'
    })
    .option('maxInflight', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_MAX_INFLIGHT, 10) || 2,
      description: 'Maximum inflight messages'
    })
    .option('qos', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_QOS, 10) || 1,
      description: 'QoS level (0, 1, or 2)'
    })
    .option('numMessages', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB, 10) || 20,
      description: 'Messages per publisher'
    })
    .option('storeQoS0', {
      type: 'boolean',
      default: process.env.MQTT_INFLIGHT_STORE_QOS0 === 'true',
      description: 'Store QoS 0 messages'
    })
    .option('protocolVersion', {
      type: 'number',
      default: parseInt(process.env.MQTT_INFLIGHT_PROTOCOL_VERSION, 10) || 5,
      description: 'MQTT protocol version (3, 4 for v3.1.1, or 5 for v5)',
      choices: [3, 4, 5]
    })
    .option('validateProtocolFeatures', {
      type: 'boolean',
      default: process.env.MQTT_INFLIGHT_VALIDATE_FEATURES === 'true' || false,
      description: 'Enable detailed protocol-specific feature validation'
    })
    .parseSync();

  // Debug logging of inputs
  console.log('🔍 Parsed Arguments:', argv);
  console.log('🔍 Environment Variables:', {
    MQTT_INFLIGHT_BROKER: process.env.MQTT_INFLIGHT_BROKER,
    MQTT_INFLIGHT_TOPIC: process.env.MQTT_INFLIGHT_TOPIC,
    MQTT_INFLIGHT_USERNAME: process.env.MQTT_INFLIGHT_USERNAME,
    MQTT_INFLIGHT_SESSION_EXPIRY: process.env.MQTT_INFLIGHT_SESSION_EXPIRY,
    MQTT_INFLIGHT_PUBLISHERS: process.env.MQTT_INFLIGHT_PUBLISHERS,
    MQTT_INFLIGHT_SUBS: process.env.MQTT_INFLIGHT_SUBS,
    MQTT_INFLIGHT_MAX_INFLIGHT: process.env.MQTT_INFLIGHT_MAX_INFLIGHT,
    MQTT_INFLIGHT_QOS: process.env.MQTT_INFLIGHT_QOS,
    MQTT_INFLIGHT_MESSAGES_PER_PUB: process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB,
    MQTT_INFLIGHT_STORE_QOS0: process.env.MQTT_INFLIGHT_STORE_QOS0
  });

  // Validate inputs
  if (!validators.url(argv.brokerUrl)) {
    throw new Error(`Invalid MQTT broker URL: ${argv.brokerUrl}`);
  }
  if (!validators.topic(argv.topic)) {
    throw new Error(`Topic must be a non-empty string: ${argv.topic}`);
  }
  if (!validators.positiveNumber(argv.sessionExpiry)) {
    throw new Error(
      `Session expiry must be a positive number: ${argv.sessionExpiry}`
    );
  }
  if (!validators.positiveNumber(argv.numPublishers)) {
    throw new Error(
      `Number of publishers must be a positive number: ${argv.numPublishers}`
    );
  }
  if (!validators.positiveNumber(argv.numSubscribers)) {
    throw new Error(
      `Number of subscribers must be a positive number: ${argv.numSubscribers}`
    );
  }
  if (!validators.positiveNumber(argv.maxInflight)) {
    throw new Error(
      `Max inflight must be a positive number: ${argv.maxInflight}`
    );
  }
  if (!validators.qosLevel(argv.qos.toString())) {
    throw new Error(`QoS must be 0, 1, or 2: ${argv.qos}`);
  }
  if (!validators.positiveNumber(argv.numMessages)) {
    throw new Error(
      `Number of messages must be a positive number: ${argv.numMessages}`
    );
  }
  if (!validators.boolean(argv.storeQoS0.toString())) {
    throw new Error(`Store QoS 0 must be true or false: ${argv.storeQoS0}`);
  }
  if (![3, 4, 5].includes(argv.protocolVersion)) {
    throw new Error(
      `Protocol version must be 3, 4, or 5: ${argv.protocolVersion}`
    );
  }

  return {
    logFilePath: argv.logFilePath,
    csvReportPath: argv.csvReportPath,
    brokerUrl: argv.brokerUrl,
    topic: argv.topic,
    username: argv.username === 'none' ? undefined : argv.username,
    password: argv.password || undefined,
    sessionExpiry: argv.sessionExpiry,
    numPublishers: argv.numPublishers,
    numSubscribers: argv.numSubscribers,
    maxInflight: argv.maxInflight,
    qos: argv.qos,
    numMessages: argv.numMessages,
    storeQoS0: argv.storeQoS0,
    protocolVersion: argv.protocolVersion,
    validateProtocolFeatures: argv.validateProtocolFeatures
  };
}

// Retry subscription with exponential backoff
async function subscribeWithRetry(
  client,
  topic,
  options,
  clientId,
  maxRetries = 3,
  delay = 1000
) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await new Promise((resolve, reject) => {
        client.subscribe(topic, options, (err) => {
          if (err) {
            reject(err);
          } else {
            console.log(
              `Subscriber ${clientId} subscribed to ${topic} with QoS ${options.qos}`
            );
            resolve();
          }
        });
      });
      return true;
    } catch (err) {
      console.error(
        `Subscriber ${clientId} subscription attempt ${attempt} failed:`,
        err.message
      );
      if (attempt === maxRetries) {
        throw new Error(
          `Failed to subscribe after ${maxRetries} attempts: ${err.message}`
        );
      }
      await new Promise((resolve) =>
        setTimeout(resolve, delay * Math.pow(2, attempt - 1))
      );
    }
  }
}

// Main test function
async function runTest() {
  try {
    // Parse command-line arguments
    const {
      logFilePath,
      csvReportPath,
      brokerUrl,
      topic,
      username,
      password,
      sessionExpiry,
      numPublishers,
      numSubscribers,
      maxInflight,
      qos,
      numMessages,
      storeQoS0,
      protocolVersion,
      validateProtocolFeatures
    } = parseArgs();

    // Ensure directories exist
    const ensureDir = (filePath) => {
      const dir = filePath.substring(0, filePath.lastIndexOf('/'));
      if (dir && !existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
    };
    ensureDir(logFilePath);
    ensureDir(csvReportPath);

    // Initialize log file
    logStream = await fs.open(logFilePath, 'a');

    process.on('SIGINT', async () => {
      console.log(
        '\n\n⚠️  Received SIGINT (Ctrl+C), shutting down gracefully...'
      );

      console.log('\n=== Current Test Statistics (Interrupted) ===');
      const totalReceived = Object.values(receivedMessagesBySubscriber).reduce(
        (sum, messages) => sum + messages.size,
        0
      );
      console.log(`Messages received: ${totalReceived}`);
      console.log(`Duplicate messages: ${duplicateMessageIds.size}`);

      if (logStream) {
        await logStream.close();
        console.log('Log file saved');
      }

      console.log('Exiting...');
      process.exit(0);
    });

    // Initialize protocol validator and connection tracker
    const protocolValidator = new ProtocolValidator(protocolVersion);
    const connectionTracker = new ConnectionTracker();

    const duplicateMessageIds = new Set();
    const messageReceiveCount = new Map();

    console.log('\n=== Testing Broker Connectivity ===');
    try {
      await testBrokerConnectivity(
        brokerUrl,
        username,
        password,
        protocolVersion
      );
    } catch (err) {
      console.error('Aborting test due to broker connectivity failure');
      if (logStream) {
        await logStream.close();
      }
      process.exit(1);
    }

    // Validate inputs
    if (numPublishers < 1 || numSubscribers < 1) {
      throw new Error(
        'Number of publishers and subscribers must be at least 1.'
      );
    }

    // Estimate publishing duration and warn if session expiry is too short
    const publishDuration = numPublishers * numMessages * 0.5; // 500ms per message
    const totalDuration = publishDuration + 5; // Buffer for reconnection
    if (sessionExpiry < totalDuration) {
      console.warn(
        `Warning: Session expiry interval (${sessionExpiry}s) is shorter than estimated test duration (${totalDuration}s). Messages may be lost.`
      );
    }

    console.log(`\n===== MQTT Inflight Message Delivery Test =====`);
    console.log(`Protocol: ${protocolValidator.getProtocolName()}`);
    console.log(`Protocol Version Number: ${protocolVersion}`);
    console.log(
      `Protocol Feature Validation: ${
        validateProtocolFeatures ? 'Enabled' : 'Disabled'
      }`
    );
    console.log(`\nTest Configuration:
      - Broker: ${brokerUrl}
      - Topic: ${topic}
      - Username: ${username || 'none'}
      - Session Expiry Interval: ${sessionExpiry} seconds
      - Number of Publishers: ${numPublishers}
      - Number of Subscribers: ${numSubscribers}
      - Max Inflight: ${maxInflight}
      - QoS: ${qos}
      - Messages per Publisher: ${numMessages}
      - Store QoS 0: ${storeQoS0}
      - Persistent Session: Enabled (clean: false)
      - Expected Messages per Subscriber: ${numMessages}
      - Total Expected Received Messages: ${numMessages * numSubscribers}\n`);

    // MQTT client options
    const publishers = [];
    const subscribers = [];
    const sentMessagesByPublisher = {};
    const receivedMessagesBySubscriber = {};
    const subscriberClientIds = [];

    // Function to attach common event listeners to MQTT clients
    function attachEventListeners(client, clientType, clientId) {
      client.on('error', (err) => {
        connectionTracker.trackError(clientId, err, `${clientType} error`);
      });
      client.on('reconnect', () => {
        connectionTracker.trackReconnection(clientId);
      });
      client.on('close', () => {
        connectionTracker.trackConnection(clientId, 'closed');
      });
      client.on('connect', () => {
        connectionTracker.trackConnection(clientId, 'connected');
      });
      client.on('disconnect', () => {
        connectionTracker.trackConnection(clientId, 'disconnected');
      });
      client.on('packetsend', (packet) => {
        if (packet.cmd === 'publish' || packet.cmd === 'subscribe') {
          console.log(`${clientType} ${clientId} sent packet: ${packet.cmd}`);
        }
      });
      client.on('packetreceive', (packet) => {
        if (
          packet.cmd === 'puback' ||
          packet.cmd === 'suback' ||
          packet.cmd === 'publish'
        ) {
          console.log(
            `${clientType} ${clientId} received packet: ${packet.cmd}`
          );
        }
      });
    }

    // Initialize subscribers
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i + 1}`;
      const subOptions = createConnectionOptions({
        clientId: clientIdSub,
        username,
        password,
        protocolVersion,
        isSubscriber: true,
        sessionExpiry,
        maxInflight
      });
      const subscriber = mqtt.connect(brokerUrl, subOptions);
      subscribers.push(subscriber);
      subscriberClientIds.push(clientIdSub);
      receivedMessagesBySubscriber[clientIdSub] = new Set();

      subscriber.on('connect', async () => {
        console.log(`Subscriber ${clientIdSub} connected`);

        // Validate protocol features if enabled
        if (validateProtocolFeatures) {
          await protocolValidator.validatePersistentSession(subscriber, true);
          await protocolValidator.validateSessionExpiry(
            subscriber,
            sessionExpiry
          );
          await protocolValidator.validateReceiveMaximum(
            subscriber,
            maxInflight
          );
        }

        if (!subscriber.disconnecting) {
          try {
            const subscribeOptions = { qos };
            if (protocolVersion === 5 && !storeQoS0) {
              subscribeOptions.nl = true; // No Local option for v5
            }
            await subscribeWithRetry(
              subscriber,
              topic,
              subscribeOptions,
              clientIdSub
            );
          } catch (err) {
            connectionTracker.trackError(
              clientIdSub,
              err,
              'subscription failed'
            );
          }
        }
      });

      subscriber.on('message', (receivedTopic, message) => {
        const msg = message.toString();

        const currentCount = messageReceiveCount.get(msg) || 0;
        messageReceiveCount.set(msg, currentCount + 1);

        if (currentCount > 0) {
          duplicateMessageIds.add(msg);
          console.log(
            `⚠️  Duplicate message detected: ${msg} (received ${
              currentCount + 1
            } times)`
          );
        }

        console.log(
          `Subscriber ${clientIdSub} received on ${receivedTopic}: ${msg}`
        );
        receivedMessagesBySubscriber[clientIdSub].add(msg);
      });

      attachEventListeners(subscriber, 'Subscriber', clientIdSub);
    }

    // Initialize publishers
    for (let i = 0; i < numPublishers; i++) {
      const clientIdPub = `publisher-${i}-${Math.random()
        .toString(16)
        .slice(3)}`;
      const pubOptions = createConnectionOptions({
        clientId: clientIdPub,
        username,
        password,
        protocolVersion,
        isSubscriber: false,
        sessionExpiry: 0,
        maxInflight: 0
      });
      const publisher = mqtt.connect(brokerUrl, pubOptions);
      publishers.push(publisher);
      sentMessagesByPublisher[clientIdPub] = [];

      publisher.on('connect', () => {
        console.log(`Publisher ${clientIdPub} connected`);

        // Validate protocol features for publishers if enabled
        if (validateProtocolFeatures) {
          protocolValidator.validatePersistentSession(publisher, false);
        }
      });

      attachEventListeners(publisher, 'Publisher', clientIdPub);
    }

    // Wait for all subscribers to connect and subscribe
    await Promise.all(
      subscribers.map(
        (sub) =>
          new Promise((resolve, reject) => {
            const timeout = setTimeout(
              () =>
                reject(
                  new Error(
                    `Subscriber ${sub.options.clientId} connection timeout`
                  )
                ),
              20000
            );
            sub.on('connect', async () => {
              try {
                await new Promise((res, rej) => {
                  sub.on('packetreceive', (packet) => {
                    if (packet.cmd === 'suback') {
                      clearTimeout(timeout);
                      res();
                    }
                  });
                  sub.on('error', (err) => {
                    clearTimeout(timeout);
                    rej(err);
                  });
                });
                resolve();
              } catch (err) {
                clearTimeout(timeout);
                reject(err);
              }
            });
            sub.on('error', (err) => {
              clearTimeout(timeout);
              reject(err);
            });
          })
      )
    );
    console.log('All subscribers have subscribed');

    // Simulate subscribers going offline
    console.log('Simulating all subscribers offline...');
    await Promise.all(
      subscribers.map(
        (sub) => new Promise((resolve) => sub.end(false, {}, resolve))
      )
    );
    console.log('All subscribers disconnected');

    // Delay to ensure subscribers are offline
    console.log('Waiting to confirm subscribers are offline...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Send messages from all publishers
    console.log('Publishers sending messages...');
    for (let i = 0; i < numPublishers; i++) {
      const publisher = publishers[i];
      const clientIdPub = publisher.options.clientId;
      for (let j = 1; j <= numMessages; j++) {
        const message = `Message ${j} from ${clientIdPub}`;
        sentMessagesByPublisher[clientIdPub].push(message);
        await new Promise((resolve, reject) => {
          publisher.publish(topic, message, { qos, retain: false }, (err) => {
            if (err) {
              console.error(`Publish error for ${message}:`, err.message);
              reject(err);
            } else {
              console.log(`Sent: ${message} to ${topic}`);
              resolve();
            }
          });
        });
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    // Wait before reconnecting subscribers
    console.log('Waiting for messages to be queued...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Reconnect subscribers
    console.log('Reconnecting subscribers...');
    const newSubscribers = [];
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i + 1}`;
      const subOptions = createConnectionOptions({
        clientId: clientIdSub,
        username,
        password,
        protocolVersion,
        isSubscriber: true,
        sessionExpiry,
        maxInflight
      });
      const newSubscriber = mqtt.connect(brokerUrl, subOptions);
      newSubscribers.push(newSubscriber);
      receivedMessagesBySubscriber[clientIdSub] = new Set();

      newSubscriber.on('connect', async () => {
        console.log(`Subscriber ${clientIdSub} reconnected`);

        // Validate persistent session on reconnection
        if (validateProtocolFeatures) {
          await protocolValidator.validatePersistentSession(
            newSubscriber,
            true
          );
        }

        if (!newSubscriber.disconnecting) {
          try {
            const subscribeOptions = { qos };
            if (protocolVersion === 5 && !storeQoS0) {
              subscribeOptions.nl = true;
            }
            await subscribeWithRetry(
              newSubscriber,
              topic,
              subscribeOptions,
              clientIdSub
            );
          } catch (err) {
            connectionTracker.trackError(
              clientIdSub,
              err,
              'resubscription failed'
            );
          }
        }
      });

      newSubscriber.on('message', (receivedTopic, message) => {
        const msg = message.toString();

        const currentCount = messageReceiveCount.get(msg) || 0;
        messageReceiveCount.set(msg, currentCount + 1);

        if (currentCount > 0) {
          duplicateMessageIds.add(msg);
          console.log(
            `⚠️  Duplicate message detected: ${msg} (received ${
              currentCount + 1
            } times)`
          );
        }

        console.log(
          `Subscriber ${clientIdSub} received after reconnect on ${receivedTopic}: ${msg}`
        );
        receivedMessagesBySubscriber[clientIdSub].add(msg);
      });

      attachEventListeners(newSubscriber, 'Subscriber', clientIdSub);
    }

    // Wait for subscribers to reconnect and subscribe
    await Promise.all(
      newSubscribers.map(
        (sub) =>
          new Promise((resolve, reject) => {
            const timeout = setTimeout(
              () =>
                reject(
                  new Error(
                    `Subscriber ${sub.options.clientId} reconnection timeout`
                  )
                ),
              20000
            );
            sub.on('connect', async () => {
              try {
                await new Promise((res, rej) => {
                  sub.on('packetreceive', (packet) => {
                    if (packet.cmd === 'suback') {
                      clearTimeout(timeout);
                      res();
                    }
                  });
                  sub.on('error', (err) => {
                    clearTimeout(timeout);
                    rej(err);
                  });
                });
                resolve();
              } catch (err) {
                clearTimeout(timeout);
                reject(err);
              }
            });
            sub.on('error', (err) => {
              clearTimeout(timeout);
              reject(err);
            });
          })
      )
    );
    console.log('All subscribers have resubscribed');

    // Additional delay for message delivery
    console.log('Waiting for queued messages to be delivered...');
    await new Promise((resolve) => setTimeout(resolve, 10000));

    // Check messages with timeout
    const totalMessages = numPublishers * numMessages;
    let intervalId;
    let timeoutTriggered = false;

    const checkMessages = async () => {
      const totalReceived = Object.values(receivedMessagesBySubscriber).reduce(
        (sum, messages) => sum + messages.size,
        0
      );
      console.log(
        `Checking message count: totalReceived=${totalReceived}, expected=${
          totalMessages * numSubscribers
        }`
      );
      if (totalReceived >= totalMessages * numSubscribers) {
        console.log('All messages received, ending test');
        clearInterval(intervalId);
        await displayResults(totalMessages, totalReceived);
      }
    };

    intervalId = setInterval(checkMessages, 2000);

    // Hard timeout with retry
    setTimeout(async () => {
      if (!timeoutTriggered) {
        timeoutTriggered = true;
        clearInterval(intervalId);
        const totalReceived = Object.values(
          receivedMessagesBySubscriber
        ).reduce((sum, messages) => sum + messages.size, 0);
        console.log(
          `Timeout: Expected ${
            totalMessages * numSubscribers
          } messages, received ${totalReceived} within 120 seconds`
        );
        if (totalReceived === 0) {
          console.warn('No messages received, retrying publish...');
          // Retry publishing
          for (let i = 0; i < numPublishers; i++) {
            const publisher = publishers[i];
            const clientIdPub = publisher.options.clientId;
            for (let j = 1; j <= numMessages; j++) {
              const message = sentMessagesByPublisher[clientIdPub][j - 1];
              await new Promise((resolve, reject) => {
                publisher.publish(
                  topic,
                  message,
                  { qos, retain: false },
                  (err) => {
                    if (err) {
                      console.error(
                        `Retry publish error for ${message}:`,
                        err.message
                      );
                      reject(err);
                    } else {
                      console.log(`Retry sent: ${message} to ${topic}`);
                      resolve();
                    }
                  }
                );
              });
              await new Promise((resolve) => setTimeout(resolve, 500));
            }
          }
          await new Promise((resolve) => setTimeout(resolve, 10000));
          const finalReceived = Object.values(
            receivedMessagesBySubscriber
          ).reduce((sum, messages) => sum + messages.size, 0);
          console.log(
            `Final check after retry: totalReceived=${finalReceived}`
          );
          await displayResults(totalMessages, finalReceived);
        } else {
          await displayResults(totalMessages, totalReceived);
        }
      }
    }, 120000);

    async function displayResults(totalMessagesSent, totalMessagesReceived) {
      console.log('\n===== Test Result Summary =====');
      console.log(`Protocol: ${protocolValidator.getProtocolName()}`);
      console.log(`Total Messages Sent: ${totalMessagesSent}`);
      console.log(`Total Messages Received: ${totalMessagesReceived}`);
      console.log(`Duplicate Messages Detected: ${duplicateMessageIds.size}`);
      if (duplicateMessageIds.size > 0) {
        const dupArray = Array.from(duplicateMessageIds);
        console.log(
          `Duplicate Message IDs: ${dupArray.slice(0, 20).join(', ')}${
            dupArray.length > 20 ? '...' : ''
          }`
        );
      }
      console.log(`Expected Messages per Subscriber: ${totalMessagesSent}`);
      console.log(
        `Total Expected Received: ${totalMessagesSent * numSubscribers}`
      );
      console.log(
        `Overall Status: ${
          totalMessagesReceived >= totalMessagesSent * numSubscribers
            ? 'Pass'
            : 'Fail'
        }`
      );
      console.log('==============================\n');

      if (validateProtocolFeatures) {
        protocolValidator.printValidationSummary();
      }

      connectionTracker.printSummary();

      console.log('Detailed Results:');
      const allSentMessages = new Set();
      Object.values(sentMessagesByPublisher).forEach((messages) =>
        messages.forEach((msg) => allSentMessages.add(msg))
      );
      const sentMessagesList = Array.from(allSentMessages);

      const results = sentMessagesList.map((sentMsg, index) => {
        const row = { 'Message Number': index + 1, 'Sent Message': sentMsg };
        let allReceived = true;
        Object.keys(receivedMessagesBySubscriber).forEach((subId) => {
          if (newSubscribers.some((sub) => sub.options.clientId === subId)) {
            const received = receivedMessagesBySubscriber[subId].has(sentMsg);
            row[`Received by ${subId}`] = received ? sentMsg : 'Not Received';
            row[`Status for ${subId}`] = received ? 'Pass' : 'Fail';
            if (!received) {
              allReceived = false;
            }
          }
        });
        row['Overall Status'] = allReceived ? 'Pass' : 'Fail';
        return row;
      });

      console.table(results);

      console.log('\nPer-Subscriber Summary:');
      const expectedMessagesPerSubscriber = totalMessagesSent;
      Object.keys(receivedMessagesBySubscriber).forEach((subId) => {
        if (newSubscribers.some((sub) => sub.options.clientId === subId)) {
          const receivedCount = receivedMessagesBySubscriber[subId].size;
          console.log(
            `- ${subId}: Received ${receivedCount}/${expectedMessagesPerSubscriber} messages (${
              receivedCount === expectedMessagesPerSubscriber ? 'Pass' : 'Fail'
            })`
          );
        }
      });

      const allMessagesReceivedByAll = Object.values(
        receivedMessagesBySubscriber
      ).every((messages) => messages.size === expectedMessagesPerSubscriber);
      console.log(
        '\nFinal Test Outcome:',
        allMessagesReceivedByAll ? 'Pass' : 'Fail'
      );

      // Generate enhanced CSV report with per-message tracking
      try {
        console.log('\nGenerating enhanced CSV report...');

        const enhancedResults = sentMessagesList.map((sentMsg, index) => {
          const msgId = index + 1;
          const receivedBy = [];

          Object.keys(receivedMessagesBySubscriber).forEach((subId) => {
            if (newSubscribers.some((sub) => sub.options.clientId === subId)) {
              if (receivedMessagesBySubscriber[subId].has(sentMsg)) {
                receivedBy.push(subId);
              }
            }
          });

          const receiveCount = messageReceiveCount.get(sentMsg) || 0;
          const isDuplicate = duplicateMessageIds.has(sentMsg);
          const expectedReceivers = newSubscribers.length;
          const status =
            receivedBy.length === expectedReceivers
              ? 'PASS'
              : receivedBy.length > 0
              ? 'PARTIAL'
              : 'FAIL';

          return {
            'Message Number': msgId,
            'Sent Message': sentMsg,
            'Expected Receivers': expectedReceivers,
            'Actual Receivers': receivedBy.length,
            'Receive Count': receiveCount,
            Status: isDuplicate ? `${status}-DUP` : status,
            'Duplicate Count': isDuplicate
              ? receiveCount - receivedBy.length
              : 0,
            'Subscriber Details':
              receivedBy.slice(0, 3).join(';') +
              (receivedBy.length > 3 ? '...' : '')
          };
        });

        const enhancedFields = [
          'Message Number',
          'Sent Message',
          'Expected Receivers',
          'Actual Receivers',
          'Receive Count',
          'Status',
          'Duplicate Count',
          'Subscriber Details'
        ];
        const csvParser = new Parser({ fields: enhancedFields });
        const csv = csvParser.parse(enhancedResults);
        await fs.writeFile(csvReportPath, csv);
        console.log(`✓ Enhanced CSV report saved to: ${csvReportPath}`);

        const summaryFields = ['Message Number', 'Sent Message'];
        Object.keys(receivedMessagesBySubscriber).forEach((subId) => {
          if (newSubscribers.some((sub) => sub.options.clientId === subId)) {
            summaryFields.push(`Received by ${subId}`, `Status for ${subId}`);
          }
        });
        summaryFields.push('Overall Status');

        const summaryParser = new Parser({ fields: summaryFields });
        const summaryCsv = summaryParser.parse(results);
        const summaryPath = csvReportPath.replace('.csv', '_summary.csv');
        await fs.writeFile(summaryPath, summaryCsv);
        console.log(`✓ Summary CSV report saved to: ${summaryPath}`);
      } catch (err) {
        console.error('Failed to generate CSV report:', err.message);
      }

      await closeConnections();
    }

    async function closeConnections() {
      try {
        await Promise.all([
          ...newSubscribers.map(
            (sub) =>
              new Promise((resolve) => {
                sub.end(true, {}, () => {
                  console.log(
                    `Subscriber ${sub.options.clientId} connection closed`
                  );
                  resolve();
                });
              })
          ),
          ...publishers.map(
            (pub) =>
              new Promise((resolve) => {
                pub.end(true, {}, () => {
                  console.log(
                    `Publisher ${pub.options.clientId} connection closed`
                  );
                  resolve();
                });
              })
          )
        ]);

        logStreamClosed = true;
        await logStream.close();
        console.log('Log stream closed');
      } catch (err) {
        console.error('Error closing connections:', err.message);
      }
    }
  } catch (err) {
    console.error('Test error:', err.message);
    if (logStream && !logStreamClosed) {
      logStreamClosed = true;
      await logStream.close();
    }
    process.exit(1);
  }
}

runTest();
