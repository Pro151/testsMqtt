/* eslint-disable no-console */
/* eslint-disable no-inner-declarations */
/* eslint-disable-next-line camelcase */
import mqtt from 'mqtt';
import { existsSync, mkdirSync } from 'fs';
import fs from 'fs/promises';
import { Parser } from 'json2csv';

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

// Parse command-line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const params = {};

  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, '');
    const value = args[i + 1];
    params[key] = value;
  }

  // Default values
  const defaults = {
    logFilePath: './logs/test.log',
    csvReportPath: './reports/report.csv',
    brokerUrl: 'mqtt://localhost:1883',
    topic: 'test/topic',
    username: undefined,
    password: undefined,
    sessionExpiry: '300',
    numPublishers: '1',
    numSubscribers: '1',
    maxInflight: '2',
    qos: '1',
    numMessages: '5',
    storeQoS0: 'true'
  };

  // Merge defaults with provided arguments
  const parsed = { ...defaults, ...params };

  // Validate inputs
  if (!validators.url(parsed.brokerUrl)) {
    throw new Error('Invalid MQTT broker URL');
  }
  if (!validators.topic(parsed.topic)) {
    throw new Error('Topic must be a non-empty string');
  }
  if (!validators.positiveNumber(parsed.sessionExpiry)) {
    throw new Error('Session expiry must be a positive number');
  }
  if (!validators.positiveNumber(parsed.numPublishers)) {
    throw new Error('Number of publishers must be a positive number');
  }
  if (!validators.positiveNumber(parsed.numSubscribers)) {
    throw new Error('Number of subscribers must be a positive number');
  }
  if (!validators.positiveNumber(parsed.maxInflight)) {
    throw new Error('Max inflight must be a positive number');
  }
  if (!validators.qosLevel(parsed.qos)) {
    throw new Error('QoS must be 0, 1, or 2');
  }
  if (!validators.positiveNumber(parsed.numMessages)) {
    throw new Error('Number of messages must be a positive number');
  }
  if (!validators.boolean(parsed.storeQoS0)) {
    throw new Error('Store QoS 0 must be true or false');
  }

  return {
    logFilePath: parsed.logFilePath,
    csvReportPath: parsed.csvReportPath,
    brokerUrl: parsed.brokerUrl,
    topic: parsed.topic,
    username: parsed.username === 'undefined' ? undefined : parsed.username,
    password: parsed.password === 'undefined' ? undefined : parsed.password,
    sessionExpiry: parseInt(parsed.sessionExpiry),
    numPublishers: parseInt(parsed.numPublishers),
    numSubscribers: parseInt(parsed.numSubscribers),
    maxInflight: parseInt(parsed.maxInflight),
    qos: parseInt(parsed.qos),
    numMessages: parseInt(parsed.numMessages),
    storeQoS0: parsed.storeQoS0.toLowerCase() === 'true'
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
      storeQoS0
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

    // Validate inputs
    if (numPublishers < 1 || numSubscribers < 1) {
      throw new Error(
        'Number of publishers and subscribers must be at least 1.'
      );
    }

    // Estimate publishing duration and warn if session expiry is too short
    //eslint-disable-next-line camelcase
    const publishDuration = numPublishers * numMessages * 0.5; // 500ms per message
    const totalDuration = publishDuration + 5; // Increased buffer for reconnection
    if (sessionExpiry < totalDuration) {
      console.warn(
        `Warning: Session expiry interval (${sessionExpiry}s) is shorter than the estimated test duration (${totalDuration}s). Messages may be lost.`
      );
    }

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
      - Persistent Session: Enabled (clean: false)\n`);

    // MQTT client options
    const publishers = [];
    const subscribers = [];
    const sentMessagesByPublisher = {};
    const receivedMessagesBySubscriber = {};
    const subscriberClientIds = [];

    // Function to attach common event listeners to MQTT clients
    function attachEventListeners(client, clientType, clientId) {
      client.on('error', (err) => {
        console.error(`${clientType} ${clientId} error:`, err.message);
      });
      client.on('reconnect', () => {
        console.log(`${clientType} ${clientId} is reconnecting...`);
      });
      client.on('close', () => {
        console.log(`${clientType} ${clientId} connection closed`);
      });
      client.on('packetsend', (packet) => {
        console.log(`${clientType} ${clientId} sent packet: ${packet.cmd}`);
      });
      client.on('packetreceive', (packet) => {
        console.log(`${clientType} ${clientId} received packet: ${packet.cmd}`);
      });
    }

    // Initialize subscribers
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i + 1}`; // Consistent naming: subscriber-1, subscriber-2, etc.
      const subOptions = {
        clientId: clientIdSub,
        clean: false,
        protocolVersion: 5,
        properties: {
          sessionExpiryInterval: sessionExpiry,
          receiveMaximum: maxInflight
        },
        username,
        password,
        reconnectPeriod: 5000,
        keepalive: 60
      };
      const subscriber = mqtt.connect(brokerUrl, subOptions);
      subscribers.push(subscriber);
      subscriberClientIds.push(clientIdSub);
      receivedMessagesBySubscriber[clientIdSub] = new Set();

      subscriber.on('connect', async () => {
        console.log(`Subscriber ${clientIdSub} connected`);
        if (!subscriber.disconnecting) {
          try {
            await subscribeWithRetry(
              subscriber,
              topic,
              { qos, nl: !storeQoS0 },
              clientIdSub
            );
          } catch (err) {
            console.error(
              `Subscriber ${clientIdSub} failed to subscribe:`,
              err.message
            );
          }
        }
      });

      subscriber.on('message', (receivedTopic, message) => {
        const msg = message.toString();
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
      const pubOptions = {
        clientId: clientIdPub,
        clean: true,
        username,
        password,
        reconnectPeriod: 5000,
        keepalive: 60
      };
      const publisher = mqtt.connect(brokerUrl, pubOptions);
      publishers.push(publisher);
      sentMessagesByPublisher[clientIdPub] = [];

      publisher.on('connect', () => {
        console.log(`Publisher ${clientIdPub} connected`);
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
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Reconnect subscribers
    console.log('Reconnecting subscribers...');
    const newSubscribers = [];
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i + 1}`; // Consistent naming for reconnection
      const subOptions = {
        clientId: clientIdSub,
        clean: false,
        protocolVersion: 5,
        properties: {
          sessionExpiryInterval: sessionExpiry,
          receiveMaximum: maxInflight
        },
        username,
        password,
        reconnectPeriod: 5000,
        keepalive: 60
      };
      const newSubscriber = mqtt.connect(brokerUrl, subOptions);
      newSubscribers.push(newSubscriber);
      receivedMessagesBySubscriber[clientIdSub] = new Set();

      newSubscriber.on('connect', async () => {
        console.log(`Subscriber ${clientIdSub} reconnected`);
        if (!newSubscriber.disconnecting) {
          try {
            await subscribeWithRetry(
              newSubscriber,
              topic,
              { qos, nl: !storeQoS0 },
              clientIdSub
            );
          } catch (err) {
            console.error(
              `Subscriber ${clientIdSub} failed to resubscribe:`,
              err.message
            );
          }
        }
      });

      newSubscriber.on('message', (receivedTopic, message) => {
        const msg = message.toString();
        console.log(
          `Subscriber ${clientIdSub} received after reconnect on ${receivedTopic}: ${msg}`
        );
        receivedMessagesBySubscriber[clientIdSub].add(msg);
      });

      attachEventListeners(newSubscriber, 'Subscriber', clientIdSub);
    }

    // Wait for subscribers to reconnect and resubscribe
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

    // Hard timeout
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
          } total messages, but received ${totalReceived} within 120 seconds.`
        );
        await displayResults(totalMessages, totalReceived);
      }
    }, 120000);

    async function displayResults(totalMessagesSent, totalMessagesReceived) {
      console.log('\n===== Test Result Summary =====');
      console.log(`Total Messages Sent: ${totalMessagesSent}`);
      console.log(`Total Messages Received: ${totalMessagesReceived}`);
      console.log(
        `Overall Status: ${
          totalMessagesReceived >= totalMessagesSent * numSubscribers
            ? 'Pass'
            : 'Fail'
        }`
      );
      console.log('==============================\n');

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

      // Generate CSV report
      try {
        const csvFields = ['Message Number', 'Sent Message'];
        Object.keys(receivedMessagesBySubscriber).forEach((subId) => {
          if (newSubscribers.some((sub) => sub.options.clientId === subId)) {
            csvFields.push(`Received by ${subId}`, `Status for ${subId}`);
          }
        });
        csvFields.push('Overall Status');

        const csvParser = new Parser({ fields: csvFields });
        const csv = csvParser.parse(results);
        await fs.writeFile(csvReportPath, csv);
        console.log(`CSV report generated at: ${csvReportPath}`);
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
