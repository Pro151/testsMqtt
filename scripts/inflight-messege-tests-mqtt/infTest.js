/*Flags:
- `--broker`: MQTT broker URL (default: tcp://localhost:1883)
- `--username`: MQTT username (default: '')
- `--password`: MQTT password (default: '')
- `--qos`: QoS level (0, 1, or 2) (default: 1)
- `--messages`: Number of messages to publish (default: 50)
- `--topic`: MQTT topic (default: test/inflight)

Environment variables can also be used (e.g., MQTT_BROKER, MQTT_QOS).

## Test Scenarios Covered
- Simulates publisher sending messages at random intervals.
- Subscriber connects/disconnects randomly to test online/offline receipt.
- Validates session persistence with cleanSession: false (MQTT 3.1.1 style; for MQTT 5, sessionExpiryInterval can be added).
- Tracks missed messages, success rate, and differentiates online/offline receipts.
- Covers the failed customer scenario: Multiple messages published while subscriber is offline must be queued and delivered on reconnect without loss (for QoS 1/2).
- Edge cases: Near-completion phase reduces offline time; final phase ensures all queued messages are collected.
- QoS-specific: For QoS 0, offline messages may be lost (as per spec); for 1/2, they must persist.
- Negative: Use different client IDs to verify no session resume (manual test by running multiple instances).
- Session expiry: Configurable via options (MQTT 5); test by setting short expiry and delaying reconnect.
- Multi-message offline: Explicitly tested in subscriber offline periods.
- Duplicates: Broker should handle without unnecessary dupes (logged if occur).
- Broker restart: Run test, restart broker mid-test, verify persistence if enabled on broker side.

## Extending for More Tests
- For session expiry (MQTT 5): Add `--session-expiry` flag and set in connect options.
- For retained messages: Publish with retain: true and verify.
- Logs: Console logs cover session events, message storage/delivery.

#node ./scripts/inflight-messege-tests-mqtt/infTest.js --broker mqtt://10.17.2.119:1883 --username inftest --password 9@6PE42Y_YXyQrKhB --qos 2 --messages 40 --topic test/inflight
# node ./scripts/inflight-messege-tests-mqtt/infTest.js --broker mqtts://ub7f0376.ala.us-east-1.emqxsl.com:8883 --username admin --password password --qos 2 --messages 40 --topic test/inflight


#short session expiry
# node ./scripts/inflight-messege-tests-mqtt/infTest.js --broker mqtt://10.17.2.119:1883 --username inftest --password 9@6PE42Y_YXyQrKhB --qos 2 --messages 40 --topic test/inflight --session-expiry 5 --test-mode short-expiry --online-duration 1000,3000 --offline-duration 1000,3000
#negative test
# node ./scripts/inflight-messege-tests-mqtt/infTest.js --broker mqtt://10.17.2.119:1883 --username inftest --password 9@6PE42Y_YXyQrKhB --qos 2 --messages 40 --topic test/inflight --test-mode negative --online-duration 1000,3000 --offline-duration 1000,3000
#retained messege
# node ./scripts/inflight-messege-tests-mqtt/infTest.js --broker mqtt://10.17.2.119:1883 --username inftest --password 9@6PE42Y_YXyQrKhB --qos 2 --messages 40 --topic test/inflight --retained --online-duration 15000,12000 --offline-duration 12000,9000
#external broker
#node ./scripts/inflight-messege-tests-mqtt/infTest.js --broker mqtts://ub7f0376.ala.us-east-1.emqxsl.com:8883 --username admin --password password --qos 2 --messages 40 --topic test/inflight --online-duration 8000,10000 --offline-duration 10000,9000
*/
/* eslint-disable no-console */
/* eslint-disable no-console */
/* eslint-disable no-console */
import mqtt from 'mqtt';
import { v4 as uuidv4 } from 'uuid';
import { Command } from 'commander';
import { existsSync, mkdirSync } from 'fs';
import fs from 'fs/promises';
import { Parser } from 'json2csv';

const program = new Command();

// Custom console.log to write to a log file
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

class TestMessage {
  constructor(id, content) {
    this.id = id;
    this.timestamp = new Date().toISOString();
    this.content = content;
  }
}

class TestStats {
  constructor() {
    this.publishedCount = 0;
    this.onlineReceivedCount = 0;
    this.offlineReceivedCount = 0;
    this.totalReceivedCount = 0;
    this.missedMessages = [];
    this.receivedMessages = new Set();
    this.duplicateMessages = new Set();
  }

  addPublished() {
    this.publishedCount++;
  }

  addOnlineReceived(msgID) {
    if (this.receivedMessages.has(msgID)) {
      this.duplicateMessages.add(msgID);
      console.log(`Duplicate message detected: ${msgID}`);
    } else {
      this.onlineReceivedCount++;
      this.totalReceivedCount++;
      this.receivedMessages.add(msgID);
    }
  }

  addOfflineReceived(msgID) {
    if (this.receivedMessages.has(msgID)) {
      this.duplicateMessages.add(msgID);
      console.log(`Duplicate message detected: ${msgID}`);
    } else {
      this.offlineReceivedCount++;
      this.totalReceivedCount++;
      this.receivedMessages.add(msgID);
    }
  }

  getMissedMessages() {
    this.missedMessages = [];
    for (let i = 1; i <= this.publishedCount; i++) {
      if (!this.receivedMessages.has(i)) {
        this.missedMessages.push(i);
      }
    }
    return this.missedMessages;
  }

  printStats() {
    console.log('\n=== Test Statistics ===');
    console.log(`Published Messages: ${this.publishedCount}`);
    console.log(`Online Received: ${this.onlineReceivedCount}`);
    console.log(`Offline Received: ${this.offlineReceivedCount}`);
    console.log(`Total Received: ${this.totalReceivedCount}`);
    console.log(`Missed Messages: ${this.getMissedMessages()}`);
    console.log(`Duplicate Messages: ${[...this.duplicateMessages]}`);
    console.log(
      `Success Rate: ${(
        (this.totalReceivedCount / this.publishedCount) *
        100
      ).toFixed(2)}%`
    );
    console.log('=======================');
  }
}

async function testBrokerConnectivity(broker, username, password) {
  return new Promise((resolve, reject) => {
    const clientId = `connectivity-test-${uuidv4()}`;
    const options = {
      clientId,
      username,
      password,
      clean: true,
      connectTimeout: 5000,
      rejectUnauthorized: broker.startsWith('mqtts://') ? false : undefined
    };
    const client = mqtt.connect(broker, options);
    client.on('connect', () => {
      console.log(
        `Broker connectivity test successful at ${new Date().toISOString()}`
      );
      client.end(true);
      resolve(true);
    });
    client.on('error', (err) => {
      console.error(`Broker connectivity test failed: ${err.message}`);
      client.end(true);
      reject(err);
    });
  });
}

async function runInflightTest(options) {
  const {
    broker,
    username,
    password,
    qos,
    messages: messageCount,
    topic,
    sessionExpiry,
    logFilePath,
    csvReportPath,
    retained,
    testMode,
    onlineDuration,
    offlineDuration
  } = options;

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

  console.log(
    `Starting Inflight Message Test (Mode: ${testMode || 'standard'})`
  );
  console.log(`Broker: ${broker}`);
  console.log(`QoS: ${qos}`);
  console.log(`Messages: ${messageCount}`);
  console.log(`Topic: ${topic}`);
  console.log(`Session Expiry: ${sessionExpiry} seconds`);
  console.log(`Retained Messages: ${retained}`);
  console.log(`Online Duration: ${onlineDuration.min}-${onlineDuration.max}ms`);
  console.log(
    `Offline Duration: ${offlineDuration.min}-${offlineDuration.max}ms`
  );

  // Test broker connectivity
  try {
    await testBrokerConnectivity(broker, username, password);
  } catch (err) {
    console.error('Aborting test due to broker connectivity failure');
    if (logStream && !logStreamClosed) {
      logStreamClosed = true;
      await logStream.close();
    }
    process.exit(1);
  }

  const stats = new TestStats();
  let publisherDoneResolve;
  let nearCompletionResolve;
  const publisherDone = new Promise(
    (resolve) => (publisherDoneResolve = resolve)
  );
  const nearCompletion = new Promise(
    (resolve) => (nearCompletionResolve = resolve)
  );

  // Handle signals for graceful shutdown
  process.on('SIGINT', async () => {
    console.log('Received SIGINT, shutting down...');
    stats.printStats();
    if (logStream && !logStreamClosed) {
      logStreamClosed = true;
      await logStream.close();
    }
    process.exit(0);
  });

  const clientIdSub =
    testMode === 'negative'
      ? `inflight-subscriber-${uuidv4()}`
      : `inflight-subscriber-fixed`;

  // Step 1: Start subscriber's first phase
  console.log('Starting initial subscriber phase to catch online messages...');
  await subscribePhase(
    broker,
    username,
    password,
    clientIdSub,
    topic,
    qos,
    sessionExpiry,
    stats,
    publisherDone,
    nearCompletion,
    true,
    onlineDuration
  );

  // Step 2: Start publisher
  console.log('Starting publisher after initial subscriber subscription...');
  const sentMessagesPromise = runPublisher(
    broker,
    username,
    password,
    topic,
    qos,
    messageCount,
    stats,
    publisherDoneResolve,
    nearCompletionResolve,
    retained
  );

  // Step 3: Continue subscriber logic
  await runSubscriber(
    broker,
    username,
    password,
    clientIdSub,
    topic,
    qos,
    sessionExpiry,
    stats,
    publisherDone,
    nearCompletion,
    true,
    onlineDuration,
    offlineDuration
  );

  // Step 4: Wait for publisher to complete and final message delivery
  await publisherDone;
  console.log('Publisher completed, waiting for final message delivery...');
  await new Promise((resolve) => setTimeout(resolve, 15000));

  // Step 5: Retry for missed messages (up to 3 retries)
  let retries = 0;
  const maxRetries = 3;
  while (stats.getMissedMessages().length > 0 && retries < maxRetries) {
    console.log(
      `Retry ${retries + 1}/${maxRetries} for missed messages: ${
        stats.missedMessages
      }`
    );
    await finalReceivePhase(
      broker,
      username,
      password,
      clientIdSub,
      topic,
      qos,
      sessionExpiry,
      stats
    );
    retries++;
  }

  // Step 6: Special handling for short session expiry test
  if (testMode === 'short-expiry') {
    console.log('Running short session expiry test with delayed reconnect...');
    await new Promise((resolve) =>
      setTimeout(resolve, sessionExpiry * 1000 + 1000)
    );
    await finalReceivePhase(
      broker,
      username,
      password,
      clientIdSub,
      topic,
      qos,
      sessionExpiry,
      stats
    );
  }

  // Print statistics
  stats.printStats();

  // Generate CSV report
  const sentMessages = await sentMessagesPromise;
  try {
    const results = sentMessages.map((msg, index) => {
      const received = stats.receivedMessages.has(msg.id);
      return {
        'Message Number': index + 1,
        'Sent Message': JSON.stringify(msg),
        'Received by Subscriber': received
          ? JSON.stringify(msg)
          : 'Not Received',
        Status: received ? 'Pass' : 'Fail'
      };
    });

    const csvFields = [
      'Message Number',
      'Sent Message',
      'Received by Subscriber',
      'Status'
    ];
    const csvParser = new Parser({ fields: csvFields });
    const csv = csvParser.parse(results);
    await fs.writeFile(csvReportPath, csv);
    console.log(`CSV report generated at: ${csvReportPath}`);
  } catch (err) {
    console.error('Failed to generate CSV report:', err.message);
  }

  // Close log stream
  if (logStream && !logStreamClosed) {
    logStreamClosed = true;
    await logStream.close();
    console.log('Log stream closed');
  }
}

function runPublisher(
  broker,
  username,
  password,
  topic,
  qos,
  messageCount,
  stats,
  publisherDoneResolve,
  nearCompletionResolve,
  retained
) {
  const clientId = `inflight-publisher-${uuidv4()}`;
  const options = {
    clientId,
    username,
    password,
    clean: true,
    reconnectPeriod: 5000,
    keepalive: 60,
    rejectUnauthorized: broker.startsWith('mqtts://') ? false : undefined
  };
  const client = mqtt.connect(broker, options);
  const sentMessages = [];

  client.on('connect', async () => {
    console.log(
      `Publisher ${clientId} connected at ${new Date().toISOString()}`
    );
    let messagesSent = 0;

    while (messagesSent < messageCount) {
      await new Promise((resolve) =>
        setTimeout(resolve, Math.floor(Math.random() * 2000) + 500)
      ); // 500-2500ms
      messagesSent++;
      const msg = new TestMessage(messagesSent, `Test message ${messagesSent}`);
      sentMessages.push(msg);
      const payload = JSON.stringify(msg);

      await new Promise((resolve, reject) => {
        client.publish(topic, payload, { qos, retain: retained }, (err) => {
          if (err) {
            console.error(
              `Failed to publish message ${messagesSent}: ${err.message}`
            );
            reject(err);
          } else {
            stats.addPublished();
            if (messagesSent % 5 === 0 || messagesSent === messageCount) {
              console.log(
                `Published message ${messagesSent} (retained: ${retained}) at ${new Date().toISOString()}`
              );
            }
            if (messagesSent === Math.floor(messageCount * 0.8)) {
              console.log(
                `Publisher nearing completion at message ${messagesSent}`
              );
              nearCompletionResolve();
            }
            resolve();
          }
        });
      });
    }

    console.log(`Publisher completed. Sent ${messagesSent} messages`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    publisherDoneResolve();
    client.end(true, {}, () =>
      console.log(`Publisher ${clientId} connection closed`)
    );
  });

  client.on('error', (err) => {
    console.error(`Publisher ${clientId} error: ${err.message}`);
  });

  client.on('close', () => {
    console.log(`Publisher ${clientId} connection closed`);
  });

  return sentMessages;
}

async function runSubscriber(
  broker,
  username,
  password,
  clientId,
  topic,
  qos,
  sessionExpiry,
  stats,
  publisherDone,
  nearCompletion,
  skipFirstPhase = false,
  onlineDuration,
  offlineDuration
) {
  if (!skipFirstPhase) {
    await subscribePhase(
      broker,
      username,
      password,
      clientId,
      topic,
      qos,
      sessionExpiry,
      stats,
      publisherDone,
      nearCompletion,
      true,
      onlineDuration
    );
  }

  let isOnline = true;
  while (isOnline) {
    isOnline = await subscribePhase(
      broker,
      username,
      password,
      clientId,
      topic,
      qos,
      sessionExpiry,
      stats,
      publisherDone,
      nearCompletion,
      false,
      onlineDuration
    );
    if (!isOnline) {
      console.log(
        'Publisher finished during subscribe phase, entering final phase...'
      );
      await finalReceivePhase(
        broker,
        username,
        password,
        clientId,
        topic,
        qos,
        sessionExpiry,
        stats
      );
      break;
    }

    let isNearCompletion = false;
    await Promise.race([
      nearCompletion.then(() => {
        isNearCompletion = true;
      }),
      publisherDone,
      new Promise((resolve) => setTimeout(resolve, 0))
    ]);

    const offlineDurationMs = isNearCompletion
      ? Math.floor(
          Math.random() *
            (offlineDuration.nearMax - offlineDuration.nearMin + 1)
        ) + offlineDuration.nearMin
      : Math.floor(
          Math.random() * (offlineDuration.max - offlineDuration.min + 1)
        ) + offlineDuration.min;
    console.log(
      `Subscriber going offline for ${offlineDurationMs}ms at ${new Date().toISOString()}`
    );
    await new Promise((resolve) => setTimeout(resolve, offlineDurationMs));

    try {
      await publisherDone;
      console.log('Publisher finished during offline period, reconnecting...');
      await finalReceivePhase(
        broker,
        username,
        password,
        clientId,
        topic,
        qos,
        sessionExpiry,
        stats
      );
      break;
    } catch {
      // Continue if publisher not done
    }
  }
}

async function subscribePhase(
  broker,
  username,
  password,
  clientId,
  topic,
  qos,
  sessionExpiry,
  stats,
  publisherDone,
  nearCompletion,
  isInitial = false,
  onlineDuration
) {
  return new Promise((resolve) => {
    const options = {
      clientId,
      username,
      password,
      clean: false,
      protocolVersion: 5,
      properties: {
        sessionExpiryInterval: sessionExpiry
      },
      reconnectPeriod: 5000,
      keepalive: 60,
      connectTimeout: 5000,
      rejectUnauthorized: broker.startsWith('mqtts://') ? false : undefined
    };
    const client = mqtt.connect(broker, options);
    let isFirstConnection = true;

    client.on('connect', () => {
      console.log(
        `Subscriber ${clientId} connected at ${new Date().toISOString()}`
      );
      client.subscribe(topic, { qos }, (err) => {
        if (err) {
          console.error(
            `Subscriber ${clientId} subscribe failed: ${err.message}`
          );
          client.end(true);
          resolve(false);
        } else {
          console.log(
            `Subscriber ${clientId} subscribed to ${topic} with QoS ${qos} at ${new Date().toISOString()}`
          );
        }
      });

      const onlineDurationMs = isInitial
        ? Math.floor(
            Math.random() *
              (onlineDuration.initialMax - onlineDuration.initialMin + 1)
          ) + onlineDuration.initialMin
        : Math.floor(
            Math.random() * (onlineDuration.max - onlineDuration.min + 1)
          ) + onlineDuration.min;
      console.log(
        `Subscriber staying online for ${onlineDurationMs}ms (initial: ${isInitial}) at ${new Date().toISOString()}`
      );

      setTimeout(() => {
        isFirstConnection = false;
      }, 500);

      const timeout = setTimeout(() => {
        console.log(
          `Subscriber going offline (keeping session) at ${new Date().toISOString()}`
        );
        client.end(false, {}, () => resolve(true));
      }, onlineDurationMs);

      publisherDone.then(() => {
        clearTimeout(timeout);
        resolve(false);
      });

      nearCompletion.then(() => {
        clearTimeout(timeout);
        console.log('Publisher nearing completion, extending online time...');
        setTimeout(() => {
          client.end(false, {}, () => resolve(true));
        }, onlineDuration.nearMax);
      });
    });

    client.on('message', (topic, payload) => {
      const receiveTime = new Date().toISOString();
      try {
        const testMsg = JSON.parse(payload.toString());
        console.log(`Message ${testMsg.id} received at ${receiveTime}`);
        if (isFirstConnection) {
          stats.addOfflineReceived(testMsg.id);
          console.log(
            `Offline received message ${testMsg.id} - Payload: ${payload}`
          );
        } else {
          stats.addOnlineReceived(testMsg.id);
          console.log(
            `Online received message ${testMsg.id} - Payload: ${payload}`
          );
        }
      } catch (err) {
        console.error(`Failed to parse message: ${err.message}`);
      }
    });

    client.on('error', (err) => {
      console.error(`Subscriber ${clientId} error: ${err.message}`);
      client.end(true);
      resolve(false);
    });

    client.on('close', () => {
      console.log(
        `Subscriber ${clientId} connection closed at ${new Date().toISOString()}`
      );
    });
  });
}

async function finalReceivePhase(
  broker,
  username,
  password,
  clientId,
  topic,
  qos,
  sessionExpiry,
  stats
) {
  return new Promise((resolve) => {
    const options = {
      clientId,
      username,
      password,
      clean: false,
      protocolVersion: 5,
      properties: {
        sessionExpiryInterval: sessionExpiry
      },
      reconnectPeriod: 5000,
      keepalive: 60,
      connectTimeout: 5000,
      rejectUnauthorized: broker.startsWith('mqtts://') ? false : undefined
    };
    const client = mqtt.connect(broker, options);

    client.on('connect', () => {
      console.log(
        `Final phase: Subscriber ${clientId} connected for final message collection at ${new Date().toISOString()}`
      );
      client.subscribe(topic, { qos }, (err) => {
        if (err) {
          console.error(`Final phase subscribe failed: ${err.message}`);
          client.end(true);
          resolve();
        } else {
          console.log(
            'Final phase: Staying online to collect all remaining messages...'
          );
        }
      });

      setTimeout(() => {
        console.log('Final phase: Message collection complete');
        client.end(true, {}, () => {
          console.log(`Subscriber ${clientId} connection closed`);
          resolve();
        });
      }, 15000);
    });

    client.on('message', (topic, payload) => {
      try {
        const testMsg = JSON.parse(payload.toString());
        stats.addOfflineReceived(testMsg.id);
        console.log(
          `Final phase received message ${
            testMsg.id
          } - Payload: ${payload} at ${new Date().toISOString()}`
        );
      } catch (err) {
        console.error(`Failed to parse message: ${err.message}`);
      }
    });

    client.on('error', (err) => {
      console.error(`Subscriber ${clientId} error: ${err.message}`);
      client.end(true);
      resolve();
    });
  });
}

// Parse duration ranges (e.g., "1000,3000" -> { min: 1000, max: 3000 })
function parseDurationRange(value, defaultMin, defaultMax, envVar) {
  const envValue = process.env[envVar];
  const rawValue = value || envValue || `${defaultMin},${defaultMax}`;
  const [min, max] = rawValue.split(',').map((v) => parseInt(v.trim(), 10));
  if (isNaN(min) || isNaN(max) || min < 0 || max < 0) {
    throw new Error(
      `Invalid duration range "${rawValue}". Must be "min,max" where min and max are positive integers.`
    );
  }
  // Swap if min > max
  const actualMin = Math.min(min, max);
  const actualMax = Math.max(min, max);
  console.log(
    `Parsed duration range ${rawValue}: using ${actualMin}-${actualMax}ms`
  );
  return { min: actualMin, max: actualMax };
}

program
  .name('inflight-test')
  .description("Test MQTT broker's ability to forward offline messages")
  .option(
    '-b, --broker <url>',
    'MQTT broker URL',
    process.env.MQTT_BROKER || 'mqtt://10.17.2.119:1883'
  )
  .option(
    '-u, --username <string>',
    'MQTT username',
    process.env.MQTT_USERNAME || 'inftest'
  )
  .option(
    '-p, --password <string>',
    'MQTT password',
    process.env.MQTT_PASSWORD || '9@6PE42Y_YXyQrKhB'
  )
  .option(
    '-q, --qos <number>',
    'MQTT QoS level (0, 1, or 2)',
    (value) => {
      const parsed = parseInt(value, 10);
      if (isNaN(parsed) || ![0, 1, 2].includes(parsed)) {
        throw new Error('QoS must be 0, 1, or 2');
      }
      return parsed;
    },
    process.env.MQTT_QOS ? parseInt(process.env.MQTT_QOS, 10) : 1
  )
  .option(
    '-m, --messages <number>',
    'Number of test messages to publish',
    (value) => {
      const parsed = parseInt(value, 10);
      if (isNaN(parsed) || parsed <= 0) {
        throw new Error('Number of messages must be a positive integer');
      }
      return parsed;
    },
    process.env.MESSAGE_COUNT ? parseInt(process.env.MESSAGE_COUNT, 10) : 50
  )
  .option(
    '-t, --topic <string>',
    'MQTT topic to use for testing',
    process.env.MQTT_TOPIC || 'test/inflight'
  )
  .option(
    '-s, --session-expiry <number>',
    'Session expiry interval in seconds',
    (value) => {
      const parsed = parseInt(value, 10);
      if (isNaN(parsed) || parsed < 0) {
        throw new Error('Session expiry must be a non-negative integer');
      }
      return parsed;
    },
    process.env.MQTT_SESSION_EXPIRY
      ? parseInt(process.env.MQTT_SESSION_EXPIRY, 10)
      : 500
  )
  .option(
    '-l, --log-file-path <string>',
    'Path to log file',
    process.env.MQTT_LOG_FILE_PATH || './logs/test.log'
  )
  .option(
    '-c, --csv-report-path <string>',
    'Path to CSV report',
    process.env.MQTT_CSV_REPORT_PATH || './reports/test_report.csv'
  )
  .option('-r, --retained', 'Publish messages with retain flag', false)
  .option(
    '--test-mode <string>',
    'Test mode: standard, negative, short-expiry',
    'standard'
  )
  .option(
    '--online-duration <min>,<max>',
    'Online duration range in ms (min,max)',
    (value) => parseDurationRange(value, 1000, 3000, 'MQTT_ONLINE_DURATION'),
    { min: 1000, max: 3000 }
  )
  .option(
    '--offline-duration <min>,<max>',
    'Offline duration range in ms (min,max)',
    (value) => parseDurationRange(value, 1000, 3000, 'MQTT_OFFLINE_DURATION'),
    { min: 1000, max: 3000 }
  )
  .action(async (options) => {
    try {
      // Add near-completion and initial phase durations
      options.onlineDuration = {
        ...options.onlineDuration,
        initialMin: options.onlineDuration.min + 2000, // +2s for initial phase
        initialMax: options.onlineDuration.max + 2000,
        nearMax: Math.min(options.onlineDuration.max, 1500) // Max 1.5s near completion
      };
      options.offlineDuration = {
        ...options.offlineDuration,
        nearMin: Math.min(options.offlineDuration.min, 500), // Min 0.5s near completion
        nearMax: Math.min(options.offlineDuration.max, 1500) // Max 1.5s near completion
      };
      await runInflightTest(options);
    } catch (err) {
      console.error('Test error:', err.message);
      if (logStream && !logStreamClosed) {
        logStreamClosed = true;
        await logStream.close();
      }
      process.exit(1);
    }
  });

program.parse(process.argv);
