/* eslint-disable no-console */
import mqtt from 'mqtt';
//const mqtt = require('mqtt');
import { createInterface } from 'readline/promises';
import { createWriteStream, promises as fsPromises } from 'fs';

// Setup readline for user input
const rl = createInterface({
  input: process.stdin,
  output: process.stdout
});

const prompt = async (question) => await rl.question(question);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Logs for sent and received messages
const sentMessages = new Map(); // Map of publisher name to Set of message IDs
const receivedMessages = new Map(); // Map of subscriber name to Set of message IDs
const offlinePeriodMessages = new Map(); // Map of offline period (e.g., '1st') to Set of message IDs
const gapPeriodMessages = new Map(); // Map of gap period (e.g., 'Gap after 1st') to Set of message IDs

// Setup log file writing
let logStream = null;
const originalConsole = {
  log: console.log,
  error: console.error,
  table: console.table
};

// Custom console methods to write to both terminal and file
const setupLogging = async (filePath) => {
  try {
    // Ensure the directory exists
    const pathParts = filePath.split('/');
    const dirPath = pathParts.slice(0, -1).join('/');
    if (dirPath) {
      await fsPromises.mkdir(dirPath, { recursive: true });
    }

    // Create write stream for the log file
    logStream = createWriteStream(filePath, { flags: 'a' });

    // Override console methods to write to both terminal and file
    console.log = (...args) => {
      const message = `${new Date().toISOString()} [LOG]: ${args.join(' ')}\n`;
      originalConsole.log(...args); // Write to terminal
      if (logStream) {
        logStream.write(message);
      } // Write to file
    };

    console.error = (...args) => {
      const message = `${new Date().toISOString()} [ERROR]: ${args.join(
        ' '
      )}\n`;
      originalConsole.error(...args);
      if (logStream) {
        logStream.write(message);
      }
    };

    console.table = (data, columns) => {
      // Format table as string for file
      let tableStr = '\n';
      if (Array.isArray(data)) {
        // Headers
        const headers = columns || Object.keys(data[0] || {});
        tableStr += headers.join(' | ') + '\n';
        tableStr += headers.map(() => '-').join(' | ') + '\n';
        // Rows
        data.forEach((row) => {
          tableStr +=
            headers.map((header) => row[header] || '').join(' | ') + '\n';
        });
      }
      const message = `${new Date().toISOString()} [TABLE]:\n${tableStr}`;
      originalConsole.table(data, columns); // Write to terminal
      if (logStream) {
        logStream.write(message);
      } // Write to file
    };
    console.log(`Logging to file: ${filePath}`);
  } catch (err) {
    console.error(`Failed to setup logging to ${filePath}: ${err.message}`);
    process.exit(1);
  }
};

// Cleanup logging
const cleanupLogging = () => {
  // Restore original console methods
  console.log = originalConsole.log;
  console.error = originalConsole.error;
  console.table = originalConsole.table;

  // Close the log stream
  if (logStream) {
    logStream.end();
    logStream = null;
  }
};

// Setup MQTT client
const setupClient = (clientName, config, isSubscriber = false) => {
  const clientId = `Client_${clientName}_${
    isSubscriber ? 'sub' : 'pub'
  }_${Date.now()}`; // Unique client ID
  let cleanSession = true; // Start with clean session to clear old state
  const options = {
    clientId,
    protocolVersion: 4,
    keepalive: 60,
    reconnectPeriod: 5000,
    clean: cleanSession,
    queueQoSZero: isSubscriber
  };

  if (config.username) {
    options.username = config.username;
    options.password = config.password;
  }

  const client = mqtt.connect(`mqtt://${config.host}:${config.port}`, options);

  if (isSubscriber) {
    client.on('message', (topic, message) => {
      const messageStr = message.toString();
      const messageId = messageStr.split(' (ID: ')[1]?.split(')')[0];
      if (messageId) {
        if (!receivedMessages.has(clientName)) {
          receivedMessages.set(clientName, new Set());
        }
        const receivedSet = receivedMessages.get(clientName);
        const sizeBefore = receivedSet.size;
        receivedSet.add(messageId);
        if (receivedSet.size === sizeBefore) {
          console.log(
            `${clientName} received duplicate message ID: ${messageId}`
          );
        }
        console.log(
          `${clientName} received: ${messageStr} on topic ${topic} at ${new Date().toISOString()}`
        );
        // Log if message was sent during an offline period
        for (const [period, messages] of offlinePeriodMessages) {
          if (messages.has(messageId)) {
            console.log(
              `${clientName} received offline period message (ID: ${messageId}) from ${period}`
            );
          }
        }
      } else {
        console.error(
          `${clientName} failed to parse message ID from: ${messageStr}`
        );
      }
    });
  }

  client.on('connect', () => {
    console.log(`${clientName} connected to broker`);
    if (isSubscriber) {
      // After first connection, switch to persistent session
      if (cleanSession) {
        cleanSession = false;
        client.options.clean = false;
        client.reconnect();
        return;
      }
      // Delay subscription to ensure connection stability
      setTimeout(() => {
        const subscribeWithRetry = (attempt = 1, maxAttempts = 3) => {
          if (!client.connected) {
            console.log(
              `${clientName} subscription aborted: client not connected`
            );
            return;
          }
          client.subscribe(
            config.topic,
            { qos: config.qos },
            (err, granted) => {
              if (err) {
                console.error(
                  `${clientName} subscription error: ${err.message}`
                );
                if (attempt < maxAttempts && client.connected) {
                  console.log(
                    `${clientName} retrying subscription (attempt ${
                      attempt + 1
                    })...`
                  );
                  setTimeout(
                    () => subscribeWithRetry(attempt + 1, maxAttempts),
                    5000
                  ); // Increased retry delay
                } else {
                  console.error(
                    `${clientName} subscription failed after ${maxAttempts} attempts or client disconnected`
                  );
                }
                return;
              }
              if (!granted || granted.length === 0) {
                console.error(
                  `${clientName} subscription failed: Invalid acknowledgment`
                );
                if (attempt < maxAttempts && client.connected) {
                  console.log(
                    `${clientName} retrying subscription (attempt ${
                      attempt + 1
                    })...`
                  );
                  setTimeout(
                    () => subscribeWithRetry(attempt + 1, maxAttempts),
                    5000
                  );
                } else {
                  console.error(
                    `${clientName} subscription failed after ${maxAttempts} attempts or client disconnected`
                  );
                }
                return;
              }
              console.log(
                `${clientName} subscribed to ${config.topic} (QoS: ${granted[0].qos})`
              );
            }
          );
        };
        subscribeWithRetry();
      }, 500); // Delay subscription by 2 seconds
    }
  });

  client.on('error', (err) =>
    console.error(`${clientName} error: ${err.message}`)
  );
  client.on('close', () => console.log(`${clientName} connection closed`));

  return client;
};

// Wait for client connection
const waitForConnection = (client, clientName) => {
  return new Promise((resolve, reject) => {
    if (client.connected) {
      resolve();
      return;
    }
    const timeout = setTimeout(() => {
      reject(new Error(`${clientName} failed to connect within 10 seconds`));
    }, 10000);
    client.once('connect', () => {
      clearTimeout(timeout);
      resolve();
    });
    client.once('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
};

// Get user input with validation
const getUserInput = async () => {
  const config = {};
  config.host = await prompt('Enter MQTT broker hostname (e.g., localhost): ');
  config.port = await prompt('Enter MQTT broker port (e.g., 1883): ');
  config.qos = parseInt(await prompt('Enter QoS level (1 or 2): ')) || 1;

  let numPublishers;
  let isValidPublishers = false;
  while (!isValidPublishers) {
    numPublishers = parseInt(
      await prompt('Enter number of publishers (minimum 1): ')
    );
    if (!isNaN(numPublishers) && numPublishers >= 1) {
      config.numPublishers = numPublishers;
      isValidPublishers = true;
    } else {
      console.log('Invalid input. Number of publishers must be at least 1.');
    }
  }

  let numSubscribers;
  let isValidSubscribers = false;
  while (!isValidSubscribers) {
    numSubscribers = parseInt(
      await prompt('Enter number of subscribers (minimum 1): ')
    );
    if (!isNaN(numSubscribers) && numSubscribers >= 1) {
      config.numSubscribers = numSubscribers;
      isValidSubscribers = true;
    } else {
      console.log('Invalid input. Number of subscribers must be at least 1.');
    }
  }

  config.offlineDuration = parseInt(
    await prompt('Enter offline duration for subscriber (seconds): ')
  );
  config.numOfflinePeriods = parseInt(
    await prompt('Enter number of offline periods (minimum 1): ')
  );
  config.offlineGap = parseInt(
    await prompt('Enter gap between offline periods (seconds, minimum 0): ')
  );
  config.offlineSubscriber = parseInt(
    await prompt(
      `Enter subscriber number to go offline (1 to ${config.numSubscribers}): `
    )
  );
  config.onlineSegmentDuration = parseInt(
    await prompt('Enter duration of each online segment (seconds, minimum 1): ')
  );
  config.topic = await prompt('Enter topic name (e.g., test/inflight): ');
  config.username = await prompt('Enter MQTT username (leave blank if none): ');
  if (config.username) {
    config.password = await prompt('Enter MQTT password: ');
  }
  config.logFilePath = await prompt(
    'Enter file path to save logs (e.g., logs/test.log): '
  );

  // Calculate test duration
  const totalOfflineTime = config.numOfflinePeriods * config.offlineDuration;
  const totalGapTime = (config.numOfflinePeriods - 1) * config.offlineGap;
  const totalOnlineTime =
    (config.numOfflinePeriods + 1) * config.onlineSegmentDuration;
  config.testDuration = totalOfflineTime + totalGapTime + totalOnlineTime;
  console.log(`Calculated test duration: ${config.testDuration} seconds`);

  return config;
};

// Publish messages
const runPublishLoop = async (
  client,
  clientName,
  config,
  offlinePeriodsPromise,
  gapPeriodsPromise
) => {
  const startTime = Date.now();
  let messageId = 0;
  const periodTrackingPromises = [];

  if (!sentMessages.has(clientName)) {
    sentMessages.set(clientName, new Set());
  }
  const publisherMessages = sentMessages.get(clientName);

  console.log(
    `${clientName} starting publish loop at ${new Date().toISOString()}`
  );

  while (Date.now() - startTime < config.testDuration * 1000) {
    messageId++;
    const message = `Message ${messageId} from ${clientName} (ID: ${clientName}_${messageId})`;
    const periodTrackingPromise = new Promise((resolve) => {
      if (!client.connected) {
        console.error(
          `${clientName} not connected, skipping publish of message ${messageId}`
        );
        resolve();
        return;
      }
      client.publish(
        config.topic,
        message,
        { qos: config.qos, retain: false },
        (err) => {
          if (!err) {
            console.log(`${clientName} sent: ${message}`);
            publisherMessages.add(`${clientName}_${messageId}`);
            const currentTime = (Date.now() - startTime) / 1000;
            Promise.all([offlinePeriodsPromise, gapPeriodsPromise])
              .then(([offlinePeriods, gapPeriods]) => {
                let isOfflinePeriod = false;
                for (const [
                  period,
                  { start, end }
                ] of offlinePeriods.entries()) {
                  if (currentTime >= start && currentTime <= end) {
                    if (!offlinePeriodMessages.has(period)) {
                      offlinePeriodMessages.set(period, new Set());
                    }
                    offlinePeriodMessages
                      .get(period)
                      .add(`${clientName}_${messageId}`);
                    isOfflinePeriod = true;
                    break;
                  }
                }
                if (!isOfflinePeriod && gapPeriods) {
                  for (const [gap, { start, end }] of gapPeriods.entries()) {
                    if (currentTime >= start && currentTime <= end) {
                      if (!gapPeriodMessages.has(gap)) {
                        gapPeriodMessages.set(gap, new Set());
                      }
                      gapPeriodMessages
                        .get(gap)
                        .add(`${clientName}_${messageId}`);
                      break;
                    }
                  }
                }
              })
              .catch((err) => {
                console.error(
                  `${clientName} error processing periods: ${err.message}`
                );
              })
              .finally(() => resolve());
          } else {
            console.error(
              `${clientName} publish error for message ${messageId}: ${err.message}`
            );
            resolve();
          }
        }
      );
    });
    periodTrackingPromises.push(periodTrackingPromise);
    await delay(500); // Send every 2000ms
  }

  return Promise.all(periodTrackingPromises);
};

// Take specified subscriber offline and reconnect
const runOfflineTest = async (client, clientName, config, periodNumber) => {
  const ordinal =
    periodNumber === 1
      ? '1st'
      : periodNumber === 2
      ? '2nd'
      : periodNumber === 3
      ? '3rd'
      : `${periodNumber}th`;
  console.log(
    `${clientName} going offline for ${ordinal} time for ${config.offlineDuration} seconds`
  );
  await new Promise((resolve) => client.end(true, {}, resolve)); // Ensure full disconnection
  await delay(config.offlineDuration * 1000);
  console.log(
    `${clientName} attempting to reconnect after ${ordinal} offline...`
  );
  client.reconnect();
  await waitForConnection(client, clientName);
  console.log(`${clientName} reconnected after ${ordinal} offline`);
};

// Schedule and run offline periods

const scheduleOfflinePeriods = async (client, clientName, config) => {
  // eslint-disable-next-line no-unused-vars
  const totalOfflineTime = config.numOfflinePeriods * config.offlineDuration;
  // eslint-disable-next-line no-unused-vars
  const totalGapTime = (config.numOfflinePeriods - 1) * config.offlineGap;
  // eslint-disable-next-line no-unused-vars
  const totalOnlineTime =
    (config.numOfflinePeriods + 1) * config.onlineSegmentDuration;
  const offlinePeriods = new Map();
  const gapPeriods = new Map();
  let currentTime = config.onlineSegmentDuration; // Start after the first online segment

  for (let i = 1; i <= config.numOfflinePeriods; i++) {
    const ordinal =
      i === 1 ? '1st' : i === 2 ? '2nd' : i === 3 ? '3rd' : `${i}th`;
    offlinePeriods.set(ordinal, {
      start: currentTime,
      end: currentTime + config.offlineDuration
    });
    currentTime += config.offlineDuration;
    if (i < config.numOfflinePeriods) {
      gapPeriods.set(`Gap after ${ordinal}`, {
        start: currentTime,
        end: currentTime + config.offlineGap
      });
      currentTime += config.offlineGap;
    }
  }

  for (let i = 1; i <= config.numOfflinePeriods; i++) {
    const ordinal =
      i === 1 ? '1st' : i === 2 ? '2nd' : i === 3 ? '3rd' : `${i}th`;
    const { start } = offlinePeriods.get(ordinal);
    await delay(start * 1000);
    await runOfflineTest(client, clientName, config, i);
  }

  return { offlinePeriods, gapPeriods };
};

// Validate message delivery and generate report
// eslint-disable-next-line no-unused-vars
const validateDelivery = (config, { offlinePeriods, gapPeriods }) => {
  console.log('\n=== Test Configuration ===');
  console.table([
    {
      Hostname: config.host,
      Port: config.port,
      QoS: config.qos,
      'Number of Publishers': config.numPublishers,
      'Number of Subscribers': config.numSubscribers,
      'Offline Subscriber': `Subscriber_${config.offlineSubscriber}`,
      'Offline Duration (s)': config.offlineDuration,
      'Number of Offline Periods': config.numOfflinePeriods,
      'Gap Between Offline Periods (s)': config.offlineGap,
      'Online Segment Duration (s)': config.onlineSegmentDuration,
      'Test Duration (s)': config.testDuration,
      Topic: config.topic,
      Username: config.username || 'None',
      Password: config.password ? '****' : 'None'
    }
  ]);

  console.log('\n=== Validating Message Delivery ===');
  const tableData = [];
  const subscriberTable = [];
  const offlineTable = [];
  const gapTable = [];
  let passCount = 0;
  let failCount = 0;
  const offlineFailures = [];
  const gapFailures = [];

  let totalSentCount = 0;
  const allSentMessageIds = new Set();
  for (const [, messages] of sentMessages) {
    totalSentCount += messages.size;
    for (const id of messages) {
      allSentMessageIds.add(id);
    }
  }

  for (let i = 1; i <= config.numSubscribers; i++) {
    const subName = `Subscriber_${i}`;
    const received = receivedMessages.get(subName) || new Set();
    const receivedCount = received.size;

    const missedMessages = [...allSentMessageIds].filter(
      (id) => !received.has(id)
    );
    const status =
      receivedCount === totalSentCount && missedMessages.length === 0
        ? 'PASSED'
        : 'FAILED';

    if (status === 'PASSED') {
      passCount++;
    } else {
      failCount++;
    }

    subscriberTable.push({
      Subscriber: subName,
      'Sent Messages': totalSentCount,
      'Received Messages': receivedCount,
      'Missed Messages': missedMessages.length,
      Status: status
    });
  }

  const offlineSubName = `Subscriber_${config.offlineSubscriber}`;
  const offlineSubReceived = receivedMessages.get(offlineSubName) || new Set();
  for (const [period, messages] of offlinePeriodMessages) {
    const sentCount = messages.size;
    const receivedCount = [...messages].filter((id) =>
      offlineSubReceived.has(id)
    ).length;
    const status = receivedCount === sentCount ? 'PASSED' : 'FAILED';

    if (status === 'FAILED') {
      failCount++;
      offlineFailures.push(period);
    } else {
      passCount++;
    }

    offlineTable.push({
      'Offline Period': period,
      'Messages Sent': sentCount,
      'Messages Received': receivedCount,
      Status: status
    });
  }

  for (const [gap, messages] of gapPeriodMessages) {
    const sentCount = messages.size;
    const subscriberResults = [];
    for (let i = 1; i <= config.numSubscribers; i++) {
      const subName = `Subscriber_${i}`;
      const received = receivedMessages.get(subName) || new Set();
      const receivedCount = [...messages].filter((id) =>
        received.has(id)
      ).length;
      const status = receivedCount === sentCount ? 'PASSED' : 'FAILED';

      if (status === 'FAILED') {
        failCount++;
        if (subName === offlineSubName) {
          gapFailures.push(`${gap} for ${subName}`);
        }
      } else {
        passCount++;
      }

      subscriberResults.push({
        Subscriber: subName,
        'Messages Sent': sentCount,
        'Messages Received': receivedCount,
        Status: status
      });
    }

    gapTable.push({
      'Gap Period': gap,
      'Messages Sent': sentCount,
      'Subscriber Results': subscriberResults
    });
  }

  for (const [pubName, messages] of sentMessages) {
    tableData.push({
      Publisher: pubName,
      'Sent Messages': messages.size,
      'Expected Receives': messages.size * config.numSubscribers,
      'Actual Receives': [...receivedMessages.values()].reduce(
        (sum, received) =>
          sum + [...received].filter((id) => id.startsWith(pubName)).length,
        0
      ),
      Status:
        subscriberTable.every((sub) => sub.Status === 'PASSED') &&
        offlineTable.every((o) => o.Status === 'PASSED') &&
        gapTable.every((g) =>
          g.SubscriberResults.every((s) => s.Status === 'PASSED')
        )
          ? 'PASSED'
          : 'FAILED'
    });
  }

  console.log('\n=== Subscriber Results ===');
  console.table(subscriberTable);
  console.log('\n=== Publisher Results ===');
  console.table(tableData);
  console.log('\n=== Offline Period Results ===');
  console.table(offlineTable);
  console.log('\n=== Gap Period Results ===');
  gapTable.forEach((gap) => {
    console.log(`\n${gap['Gap Period']}:`);
    console.table(gap['Subscriber Results']);
  });
  console.log(
    `\nNote: Publishers continued sending messages during gap periods, validated above.`
  );
  console.log(`Summary: Total Pass = ${passCount}, Total Fail = ${failCount}`);

  if (failCount === 0) {
    console.log('Test Result: PASSED');
  } else {
    console.log('Test Result: FAILED');
    if (offlineFailures.length > 0) {
      console.log(
        `Inflight message validation failed on: ${offlineFailures
          .map((p) => `${p} offline`)
          .join(', ')}`
      );
    }
    if (gapFailures.length > 0) {
      console.log(
        `Gap message validation failed on: ${gapFailures.join(', ')}`
      );
    }
    if (subscriberTable.some((sub) => sub.Status === 'FAILED')) {
      console.log('Some subscribers missed messages or counts mismatched');
    }
  }
};

// Main function
const main = async () => {
  try {
    const config = await getUserInput();

    // Setup logging to the specified file
    await setupLogging(config.logFilePath);

    rl.close();

    if (![1, 2].includes(config.qos)) {
      throw new Error('QoS must be 1 or 2');
    }
    if (config.numPublishers < 1) {
      throw new Error('Number of publishers must be at least 1');
    }
    if (config.numSubscribers < 1) {
      throw new Error('Number of subscribers must be at least 1');
    }
    if (config.offlineDuration <= 0) {
      throw new Error('Offline duration must be > 0');
    }
    if (config.numOfflinePeriods < 1) {
      throw new Error('Number of offline periods must be at least 1');
    }
    if (config.offlineGap < 0) {
      throw new Error('Gap between offline periods must be >= 0');
    }
    if (config.onlineSegmentDuration < 1) {
      throw new Error('Online segment duration must be at least 1');
    }
    if (!config.topic) {
      throw new Error('Topic name cannot be empty');
    }
    if (
      config.offlineSubscriber < 1 ||
      config.offlineSubscriber > config.numSubscribers
    ) {
      throw new Error(
        `Offline subscriber must be between 1 and ${config.numSubscribers}`
      );
    }

    const publishers = [];
    const subscribers = [];

    for (let i = 1; i <= config.numPublishers; i++) {
      const pubName = `Publisher_${i}`;
      publishers.push({ name: pubName, client: setupClient(pubName, config) });
    }

    for (let i = 1; i <= config.numSubscribers; i++) {
      const subName = `Subscriber_${i}`;
      subscribers.push({
        name: subName,
        client: setupClient(subName, config, true)
      });
    }

    const connectionPromises = [
      ...publishers.map(({ name, client }) => waitForConnection(client, name)),
      ...subscribers.map(({ name, client }) => waitForConnection(client, name))
    ];
    await Promise.all(connectionPromises);

    const offlineSubIndex = config.offlineSubscriber - 1;
    if (!subscribers[offlineSubIndex]) {
      throw new Error(`Subscriber_${config.offlineSubscriber} does not exist`);
    }

    const offlinePromise = scheduleOfflinePeriods(
      subscribers[offlineSubIndex].client,
      subscribers[offlineSubIndex].name,
      config
    );

    const offlinePeriodsPromise = offlinePromise.then(
      ({ offlinePeriods }) => offlinePeriods
    );
    const gapPeriodsPromise = offlinePromise.then(
      ({ gapPeriods }) => gapPeriods
    );

    const publishPromises = publishers.map(({ client, name }) =>
      runPublishLoop(
        client,
        name,
        config,
        offlinePeriodsPromise,
        gapPeriodsPromise
      )
    );

    await Promise.all([offlinePromise, ...publishPromises]);

    await delay(10000);

    validateDelivery(config, await offlinePromise);

    await delay(5000);
    publishers.forEach(({ client }) => client.end(true));
    subscribers.forEach(({ client }) => client.end(true));
    console.log('Test completed.');
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  } finally {
    cleanupLogging();
  }
};

main();
