/* eslint-disable no-console */
import mqtt from 'mqtt';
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
const sentMessages = new Map();
const receivedMessages = new Map();
const messageCounts = new Map();
const receivedOrder = new Map();
const offlinePeriodMessages = new Map();
const gapPeriodMessages = new Map();
const reconnectCounts = new Map();
const subscriptionStatus = new Map();

// Setup log file writing
let logStream = null;
const originalConsole = {
  log: console.log,
  error: console.error,
  table: console.table
};

// Custom console methods
const setupLogging = async (filePath) => {
  try {
    const pathParts = filePath.split('/');
    const dirPath = pathParts.slice(0, -1).join('/');
    if (dirPath) {
      await fsPromises.mkdir(dirPath, { recursive: true });
    }
    logStream = createWriteStream(filePath, { flags: 'a' });
    console.log = (...args) => {
      const message = `${new Date().toISOString()} [LOG]: ${args.join(' ')}\n`;
      originalConsole.log(...args);
      if (logStream) {
        logStream.write(message);
      }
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
      let tableStr = '\n';
      if (Array.isArray(data)) {
        const headers = columns || Object.keys(data[0] || {});
        tableStr += headers.join(' | ') + '\n';
        tableStr += headers.map(() => '-').join(' | ') + '\n';
        data.forEach((row) => {
          tableStr +=
            headers.map((header) => row[header] || '').join(' | ') + '\n';
        });
      }
      const message = `${new Date().toISOString()} [TABLE]:\n${tableStr}`;
      originalConsole.table(data, columns);
      if (logStream) {
        logStream.write(message);
      }
    };
    console.log(`Logging to file: ${filePath}`);
  } catch (err) {
    console.error(`Failed to setup logging to ${filePath}: ${err.message}`);
    process.exit(1);
  }
};

const cleanupLogging = () => {
  console.log = originalConsole.log;
  console.error = originalConsole.error;
  console.table = originalConsole.table;
  if (logStream) {
    logStream.end();
    logStream = null;
  }
};

// Setup MQTT client
const setupClient = (clientName, config, isSubscriber = false) => {
  const clientId = `Client_${clientName}_${
    isSubscriber ? 'sub' : 'pub'
  }_${Date.now()}`;
  let cleanSession = true;
  const options = {
    clientId,
    protocolVersion: 4,
    keepalive: 120, // Increased for stability
    reconnectPeriod: 10000,
    clean: cleanSession,
    queueQoSZero: isSubscriber
  };
  if (config.username) {
    options.username = config.username;
    options.password = config.password;
  }
  const client = mqtt.connect(`mqtt://${config.host}:${config.port}`, options);

  // Initialize in-flight store
  client._inflights = client._inflights || new Map();
  reconnectCounts.set(clientName, 0);
  if (isSubscriber) {
    subscriptionStatus.set(clientName, false);
  }

  if (isSubscriber) {
    console.log(
      `Note: Ensure broker is configured for persistent sessions (persistence true) and sufficient receive quota (>= ${config.maximumReceiveQuota})`
    );
    client.on('message', (topic, message) => {
      try {
        if (!subscriptionStatus.get(clientName)) {
          console.warn(
            `${clientName} received message without active subscription on topic ${topic}`
          );
          return;
        }
        const messageStr = message.toString();
        const messageId = messageStr.split(' (ID: ')[1]?.split(')')[0];
        if (messageId) {
          if (!receivedMessages.has(clientName)) {
            receivedMessages.set(clientName, new Set());
            messageCounts.set(clientName, new Map());
            receivedOrder.set(clientName, []);
          }
          receivedMessages.get(clientName).add(messageId);
          const count = (messageCounts.get(clientName).get(messageId) || 0) + 1;
          messageCounts.get(clientName).set(messageId, count);
          receivedOrder.get(clientName).push(messageId);
          if (count > 1) {
            console.warn(
              `${clientName} received duplicate message (ID: ${messageId}) at ${new Date().toISOString()}`
            );
          }
          console.log(
            `${clientName} received: ${messageStr} on topic ${topic} at ${new Date().toISOString()}`
          );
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
      } catch (err) {
        console.error(`${clientName} message processing error: ${err.message}`);
      }
    });
  }
  client.on('connect', () => {
    console.log(
      `${clientName} connected to broker at ${new Date().toISOString()}`
    );
    if (isSubscriber) {
      if (cleanSession) {
        cleanSession = false;
        client.options.clean = false;
        client._inflights = new Map();
        client.reconnect();
        return;
      }
      setTimeout(() => {
        const subscribeWithRetry = (attempt = 1, maxAttempts = 5) => {
          if (!client.connected) {
            console.log(
              `${clientName} subscription delayed: client not connected, attempt ${attempt}`
            );
            if (attempt < maxAttempts) {
              setTimeout(
                () => subscribeWithRetry(attempt + 1, maxAttempts),
                3000
              );
            } else {
              console.error(
                `${clientName} subscription failed after ${maxAttempts} attempts: client not connected`
              );
              subscriptionStatus.set(clientName, false);
              // Fallback: Re-establish client
              console.log(`${clientName} attempting to re-establish client...`);
              client.end(false, {}, () => {
                client._inflights = new Map();
                client.reconnect();
              });
            }
            return;
          }
          client.subscribe(
            config.topic,
            { qos: config.qos },
            (err, granted) => {
              if (err || !granted || granted.length === 0) {
                const errorMsg = err ? err.message : 'Invalid acknowledgment';
                console.error(
                  `${clientName} subscription error: ${errorMsg}, attempt ${attempt}`
                );
                if (attempt < maxAttempts && client.connected) {
                  console.log(
                    `${clientName} retrying subscription (attempt ${
                      attempt + 1
                    })...`
                  );
                  setTimeout(
                    () => subscribeWithRetry(attempt + 1, maxAttempts),
                    3000
                  );
                } else {
                  console.error(
                    `${clientName} subscription failed after ${maxAttempts} attempts`
                  );
                  subscriptionStatus.set(clientName, false);
                  // Fallback: Re-establish client
                  console.log(
                    `${clientName} attempting to re-establish client...`
                  );
                  client.end(false, {}, () => {
                    client._inflights = new Map();
                    client.reconnect();
                  });
                }
                return;
              }
              console.log(
                `${clientName} subscribed to ${config.topic} (QoS: ${
                  granted[0].qos
                }) at ${new Date().toISOString()}`
              );
              subscriptionStatus.set(clientName, true);
            }
          );
        };
        subscribeWithRetry();
      }, 3000); // Increased delay
    }
  });
  client.on('reconnect', () => {
    reconnectCounts.set(clientName, (reconnectCounts.get(clientName) || 0) + 1);
    console.log(`${clientName} reconnecting at ${new Date().toISOString()}`);
  });
  client.on('error', (err) =>
    console.error(
      `${clientName} error: ${err.message} at ${new Date().toISOString()}`
    )
  );
  client.on('close', () =>
    console.log(
      `${clientName} connection closed at ${new Date().toISOString()}`
    )
  );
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
      reject(new Error(`${clientName} failed to connect within 20 seconds`));
    }, 20000);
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
  config.host =
    (await prompt('Enter MQTT broker hostname (e.g., localhost): ')) ||
    'localhost';
  config.port =
    parseInt(await prompt('Enter MQTT broker port (e.g., 1883): ')) || 1883;
  while (
    ![1, 2].includes(
      (config.qos = parseInt(await prompt('Enter QoS level (1 or 2): ')) || 1)
    )
  ) {
    console.log('Invalid input. QoS must be 1 or 2.');
  }
  while (
    isNaN(
      (config.numPublishers =
        parseInt(await prompt('Enter number of publishers (minimum 1): ')) || 1)
    ) ||
    config.numPublishers < 1
  ) {
    console.log('Invalid input. Number of publishers must be at least 1.');
  }
  while (
    isNaN(
      (config.numSubscribers =
        parseInt(await prompt('Enter number of subscribers (minimum 1): ')) ||
        1)
    ) ||
    config.numSubscribers < 1
  ) {
    console.log('Invalid input. Number of subscribers must be at least 1.');
  }
  while (
    isNaN(
      (config.offlineDuration =
        parseInt(
          await prompt('Enter offline duration for subscriber (seconds): ')
        ) || 10)
    ) ||
    config.offlineDuration <= 0
  ) {
    console.log('Invalid input. Offline duration must be > 0.');
  }
  while (
    isNaN(
      (config.numOfflinePeriods =
        parseInt(
          await prompt('Enter number of offline periods (minimum 1): ')
        ) || 1)
    ) ||
    config.numOfflinePeriods < 1
  ) {
    console.log('Invalid input. Number of offline periods must be at least 1.');
  }
  while (
    isNaN(
      (config.offlineGap =
        parseInt(
          await prompt(
            'Enter gap between offline periods (seconds, minimum 0): '
          )
        ) || 0)
    ) ||
    config.offlineGap < 0
  ) {
    console.log('Invalid input. Gap between offline periods must be >= 0.');
  }
  while (
    isNaN(
      (config.offlineSubscriber =
        parseInt(
          await prompt(
            `Enter subscriber number to go offline (1 to ${config.numSubscribers}): `
          )
        ) || 1)
    ) ||
    config.offlineSubscriber < 1 ||
    config.offlineSubscriber > config.numSubscribers
  ) {
    console.log(
      `Invalid input. Offline subscriber must be between 1 and ${config.numSubscribers}.`
    );
  }
  while (
    isNaN(
      (config.onlineSegmentDuration =
        parseInt(
          await prompt(
            'Enter duration of each online segment (seconds, minimum 1): '
          )
        ) || 10)
    ) ||
    config.onlineSegmentDuration < 1
  ) {
    console.log('Invalid input. Online segment duration must be at least 1.');
  }
  while (
    isNaN(
      (config.publishInterval =
        parseInt(await prompt('Enter publish interval (ms, e.g., 100): ')) ||
        100)
    ) ||
    config.publishInterval <= 0
  ) {
    console.log('Invalid input. Publish interval must be > 0.');
  }
  while (
    isNaN(
      (config.maximumReceiveQuota =
        parseInt(await prompt('Enter maximum receive quota (e.g., 100): ')) ||
        100)
    ) ||
    config.maximumReceiveQuota < 1
  ) {
    console.log('Invalid input. Maximum receive quota must be at least 1.');
  }
  while (
    isNaN(
      (config.deliveryDelay =
        parseInt(
          await prompt(
            'Enter post-publishing delivery delay (ms, e.g., 5000): '
          )
        ) || 5000)
    ) ||
    config.deliveryDelay < 1000
  ) {
    console.log('Invalid input. Delivery delay must be at least 1000ms.');
  }
  config.topic =
    (await prompt('Enter topic name (e.g., test/inflight): ')) ||
    'test/inflight';
  config.username = await prompt('Enter MQTT username (leave blank if none): ');
  if (config.username) {
    config.password = await prompt('Enter MQTT password: ');
  }
  config.logFilePath =
    (await prompt('Enter file path to save logs (e.g., logs/test.log): ')) ||
    'logs/test.log';
  const confirmPersistence = await prompt(
    'Is broker persistence enabled? (yes/no): '
  );
  if (confirmPersistence.toLowerCase() !== 'yes') {
    console.error('Broker persistence must be enabled for this test. Exiting.');
    process.exit(1);
  }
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
      try {
        client.publish(
          config.topic,
          message,
          { qos: config.qos, retain: false },
          (err) => {
            if (!err) {
              console.log(
                `${clientName} sent: ${message} at ${new Date().toISOString()}`
              );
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
      } catch (err) {
        console.error(
          `${clientName} publish exception for message ${messageId}: ${err.message}`
        );
        resolve();
      }
    });
    periodTrackingPromises.push(periodTrackingPromise);
    await delay(config.publishInterval);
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
    `${clientName} going offline for ${ordinal} time for ${
      config.offlineDuration
    } seconds at ${new Date().toISOString()}`
  );
  await new Promise((resolve) => client.end(false, {}, resolve)); // Graceful disconnect
  await delay(config.offlineDuration * 1000 + 2000); // Extra delay for broker cleanup
  console.log(
    `${clientName} attempting reconnect after ${ordinal} offline at ${new Date().toISOString()}`
  );
  client._inflights = new Map();
  subscriptionStatus.set(clientName, false);
  client.reconnect();
  try {
    await waitForConnection(client, clientName);
    console.log(
      `${clientName} reconnected after ${ordinal} offline at ${new Date().toISOString()}`
    );
  } catch (err) {
    console.error(`${clientName} reconnect failed: ${err.message}`);
    subscriptionStatus.set(clientName, false);
  }
};

// Schedule and run offline periods
const scheduleOfflinePeriods = async (client, clientName, config) => {
  const offlinePeriods = new Map();
  const gapPeriods = new Map();
  let currentTime = config.onlineSegmentDuration;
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

// Validate message delivery
const validateDelivery = (config, { offlinePeriods, gapPeriods }) => {// eslint-disable-line no-unused-vars
  // eslint-disable-line no-unused-vars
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
      'Publish Interval (ms)': config.publishInterval,
      'Maximum Receive Quota': config.maximumReceiveQuota,
      'Delivery Delay (ms)': config.deliveryDelay,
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
  const reconnectTable = [];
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
  const offlineSubName = `Subscriber_${config.offlineSubscriber}`;
  let orderStatus = 'PASSED';
  const receivedMessagesOrder = receivedOrder.get(offlineSubName) || [];
  for (let i = 1; i < receivedMessagesOrder.length; i++) {
    const prevId = receivedMessagesOrder[i - 1].split('_')[1];
    const currId = receivedMessagesOrder[i].split('_')[1];
    if (parseInt(currId) < parseInt(prevId)) {
      orderStatus = 'FAILED';
      failCount++;
      console.error(
        `Message order violation: ${receivedMessagesOrder[i]} received before ${
          receivedMessagesOrder[i - 1]
        }`
      );
      break;
    }
  }
  for (let i = 1; i <= config.numSubscribers; i++) {
    const subName = `Subscriber_${i}`;
    const received = receivedMessages.get(subName) || new Set();
    const receivedCount = received.size;
    const missedMessages = [...allSentMessageIds].filter(
      (id) => !received.has(id)
    );
    const duplicates = [...(messageCounts.get(subName) || new Map())].filter(
      ([_, count]) => count > 1// eslint-disable-line no-unused-vars
    ); // eslint-disable-line no-unused-vars
    const status =
      receivedCount === totalSentCount &&
      missedMessages.length === 0 &&
      (config.qos === 2 ? duplicates.length === 0 : true) &&
      subscriptionStatus.get(subName)
        ? 'PASSED'
        : 'FAILED'; // eslint-disable-line no-unused-vars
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
      Duplicates: duplicates.length,
      Subscribed: subscriptionStatus.get(subName) ? 'YES' : 'NO',
      Status: status
    });
    if (missedMessages.length > 0) {
      console.error(`${subName} missed messages: ${missedMessages.join(', ')}`);
    }
    if (duplicates.length > 0) {
      console.error(
        `${subName} duplicates: ${duplicates
          .map(([id, count]) => `${id} (${count} times)`)
          .join(', ')}`
      );
    }
    reconnectTable.push({
      Client: subName,
      'Reconnect Attempts': reconnectCounts.get(subName) || 0
    });
  }
  const offlineSubReceived = receivedMessages.get(offlineSubName) || new Set();
  for (const [period, messages] of offlinePeriodMessages) {
    const sentCount = messages.size;
    const receivedCount = [...messages].filter((id) =>
      offlineSubReceived.has(id)
    ).length;
    const missedMessages = [...messages].filter(
      (id) => !offlineSubReceived.has(id)
    );
    const duplicates = [
      ...(messageCounts.get(offlineSubName) || new Map())
    ].filter(([id, count]) => messages.has(id) && count > 1);
    const quotaExceeded = sentCount > config.maximumReceiveQuota ? 'YES' : 'NO';
    const status =
      receivedCount === sentCount &&
      (config.qos === 2 ? duplicates.length === 0 : true) &&
      subscriptionStatus.get(offlineSubName)
        ? 'PASSED'
        : 'FAILED';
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
      'Missed Messages': missedMessages.length,
      Duplicates: duplicates.length,
      'Quota Exceeded': quotaExceeded,
      Status: status
    });
    if (missedMessages.length > 0) {
      console.error(
        `${offlineSubName} missed offline messages in ${period}: ${missedMessages.join(
          ', '
        )}`
      );
    }
    if (duplicates.length > 0) {
      console.error(
        `${offlineSubName} duplicates in ${period}: ${duplicates
          .map(([id, count]) => `${id} (${count} times)`)
          .join(', ')}`
      );
    }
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
      const duplicates = [...(messageCounts.get(subName) || new Map())].filter(
        ([id, count]) => messages.has(id) && count > 1
      ).length;
      const status =
        receivedCount === sentCount &&
        (config.qos === 2 ? duplicates === 0 : true) &&
        subscriptionStatus.get(subName)
          ? 'PASSED'
          : 'FAILED';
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
        Duplicates: duplicates,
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
    const duplicates = [
      ...(messageCounts.get(offlineSubName) || new Map())
    ].filter(([id, count]) => id.startsWith(pubName) && count > 1).length;
    tableData.push({
      Publisher: pubName,
      'Sent Messages': messages.size,
      'Expected Receives': messages.size * config.numSubscribers,
      'Actual Receives': [...receivedMessages.values()].reduce(
        (sum, received) =>
          sum + [...received].filter((id) => id.startsWith(pubName)).length,
        0
      ),
      Duplicates: duplicates,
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
  console.log('\n=== Message Order Validation ===');
  console.table([{ Subscriber: offlineSubName, 'Order Status': orderStatus }]);
  console.log('\n=== Reconnect Statistics ===');
  console.table(reconnectTable);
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
      console.log(
        'Some subscribers missed messages, had duplicates, or counts mismatched'
      );
    }
    if (orderStatus === 'FAILED') {
      console.log('Message delivery order validation failed');
    }
  }
};

// Main function
const main = async () => {
  let publishers = [];
  let subscribers = [];
  try {
    const config = await getUserInput();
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
    if (config.publishInterval <= 0) {
      throw new Error('Publish interval must be > 0');
    }
    if (config.maximumReceiveQuota < 1) {
      throw new Error('Maximum receive quota must be at least 1');
    }
    if (config.deliveryDelay < 1000) {
      throw new Error('Delivery delay must be at least 1000ms');
    }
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
    process.on('SIGINT', () => {
      console.log(
        'Process interrupted, closing clients at ' + new Date().toISOString()
      );
      publishers.forEach(({ client }) => client.end(false));
      subscribers.forEach(({ client }) => client.end(false));
      cleanupLogging();
      console.log('Clients closed, exiting at ' + new Date().toISOString());
      process.exit(0);
    });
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
    await delay(config.deliveryDelay);
    validateDelivery(config, await offlinePromise);
    publishers.forEach(({ client }) => client.end(false));
    subscribers.forEach(({ client }) => client.end(false));
    console.log('Test completed at ' + new Date().toISOString());
  } catch (err) {
    console.error(`Error: ${err.message} at ${new Date().toISOString()}`);
    publishers.forEach(({ client }) => client.end(false));
    subscribers.forEach(({ client }) => client.end(false));
    process.exit(1);
  } finally {
    cleanupLogging();
  }
};

main();
