/* eslint-disable no-console */
import mqtt from 'mqtt';
import { createInterface } from 'readline/promises';
import { v4 as uuidv4 } from 'uuid';

const rl = createInterface({
  input: process.stdin,
  output: process.stdout
});

const prompt = async (question) => await rl.question(question);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const publisherMessageLog = new Map();
const subscriberMessageLog = new Map();

const setupClient = (
  clientName,
  config,
  isSubscriber = false,
  persistent = false
) => {
  const clientId = persistent
    ? `PersistentClient_${uuidv4()}`
    : `${clientName}_${uuidv4()}`;
  const options = {
    clientId,
    protocolVersion: 4,
    keepalive: 60,
    reconnectPeriod: 0,
    clean: !persistent
  };

  if (config.username) {
    options.username = config.username;
    options.password = config.password;
  }

  const client = mqtt.connect(
    `mqtt://${config.broker}:${config.port}`,
    options
  );

  client.on('connect', () => {
    console.log(`${clientName} connected to broker`);
    if (isSubscriber) {
      client.subscribe(config.topic, { qos: config.qos }, (err, granted) => {
        if (err) {
          console.error(`${clientName} subscription error: ${err.message}`);
          client.end();
          process.exit(1);
        }
        const grantedQoS = granted[0].qos;
        if (grantedQoS > 2) {
          console.error(
            `${clientName} subscription failed: Broker returned invalid QoS`
          );
          client.end();
          process.exit(1);
        }
        console.log(
          `${clientName} subscribed to ${config.topic} (QoS: ${grantedQoS})`
        );
      });
    }
  });

  client.on('message', (topic, message) => {
    const messageStr = message.toString();
    const messageId = messageStr.split(' (ID: ')[1]?.split(')')[0];
    if (messageId) {
      if (!subscriberMessageLog.has(clientName)) {
        subscriberMessageLog.set(clientName, new Set());
      }
      subscriberMessageLog.get(clientName).add(messageId);
      console.log(
        `${clientName} received: ${messageStr} on topic ${topic} at ${new Date().toISOString()}`
      );
    }
  });

  client.on('error', (err) =>
    console.error(`${clientName} error: ${err.message}`)
  );
  client.on('close', () => console.log(`${clientName} connection closed`));
  client.on('offline', () => console.log(`${clientName} went offline`));

  return client;
};

const waitForConnection = (client, clientName, timeout = 5000) => {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(
        new Error(
          `${clientName} failed to connect within ${timeout / 1000} seconds`
        )
      );
    }, timeout);

    client.on('connect', () => {
      clearTimeout(timeoutId);
      resolve();
    });

    client.on('error', (err) => {
      clearTimeout(timeoutId);
      reject(new Error(`${clientName} connection error: ${err.message}`));
    });
  });
};

const getUserInput = async () => {
  const config = {};
  config.broker = await prompt('Enter MQTT broker address (e.g., localhost): ');
  config.port = await prompt('Enter MQTT broker port (e.g., 1883): ');
  config.topic = await prompt('Enter topic for messaging (e.g., test/topic): ');
  config.qos = await prompt('Enter QoS level (0, 1, or 2): ');
  config.numPublishers = await prompt('Enter number of publishers: ');
  config.numSubscribers = await prompt('Enter number of subscribers: ');
  config.testDuration = await prompt('Enter test duration in seconds: ');
  config.username = await prompt('Enter MQTT username (leave blank if none): ');
  if (config.username) {
    config.password = await prompt('Enter MQTT password: ');
  }
  return {
    broker: config.broker,
    port: parseInt(config.port),
    topic: config.topic,
    qos: parseInt(config.qos) || 1,
    numPublishers: parseInt(config.numPublishers),
    numSubscribers: parseInt(config.numSubscribers),
    testDuration: parseInt(config.testDuration),
    username: config.username || undefined,
    password: config.password || undefined
  };
};

const setupMultipleClients = async (
  count,
  type,
  config,
  persistent = false
) => {
  const clients = [];
  for (let i = 0; i < count; i++) {
    const clientName = `${type}_${i + 1}`;
    const client = setupClient(
      clientName,
      config,
      type === 'Subscriber',
      persistent
    );
    await waitForConnection(client, clientName);
    clients.push({ client, clientName });
  }
  return clients;
};

const runPublishLoop = async (client, clientName, config, durationMs) => {
  const startTime = Date.now();
  const log = new Set();
  publisherMessageLog.set(clientName, log);
  let i = 0;

  while (Date.now() - startTime < durationMs) {
    i++;
    const messageId = uuidv4();
    const message = `Message ${i} from ${clientName} (ID: ${messageId})`;
    await new Promise((resolve, reject) => {
      client.publish(config.topic, message, { qos: config.qos }, (err) => {
        if (!err) {
          console.log(`${clientName} sent: ${message}`);
          log.add(messageId);
          resolve();
        } else {
          console.error(`${clientName} publish error: ${err.message}`);
          reject(err);
        }
      });
    });
    await delay(100);
  }
};

const main = async () => {
  try {
    const config = await getUserInput();
    rl.close();

    if (![0, 1, 2].includes(config.qos)) {
      throw new Error(`Invalid QoS level: ${config.qos}`);
    }
    if (!config.topic) {
      throw new Error('Topic cannot be empty.');
    }
    if (config.numPublishers <= 0) {
      throw new Error('Number of publishers must be > 0.');
    }
    if (config.numSubscribers <= 0) {
      throw new Error('Number of subscribers must be > 0.');
    }
    if (config.testDuration <= 0) {
      throw new Error('Test duration must be > 0.');
    }

    const subscribers = await setupMultipleClients(
      config.numSubscribers,
      'Subscriber',
      config,
      true
    );
    const publishers = await setupMultipleClients(
      config.numPublishers,
      'Publisher',
      config
    );

    console.log('Starting message publishing...');
    const publishPromises = publishers.map(({ client, clientName }) =>
      runPublishLoop(client, clientName, config, config.testDuration * 1000)
    );

    await Promise.all(publishPromises);

    console.log('Waiting for message delivery...');
    await delay(5000);

    // Validate message delivery
    console.log('Validating message delivery...');
    for (const [publisherName, sentMsgs] of publisherMessageLog.entries()) {
      const expectedPerMessage = config.numSubscribers;
      const expectedTotal = sentMsgs.size * expectedPerMessage;

      let actualTotal = 0;
      for (const [, receivedMsgs] of subscriberMessageLog.entries()) {
        const receivedCount = [...sentMsgs].filter((id) =>
          receivedMsgs.has(id)
        ).length;
        actualTotal += receivedCount;
      }

      console.log(
        `${publisherName}: Sent = ${sentMsgs.size}, Expected Receives = ${expectedTotal}, Actual Receives = ${actualTotal}`
      );
      if (config.qos === 2) {
        console.log(
          actualTotal === expectedTotal
            ? `QoS2 PASSED for ${publisherName}`
            : `QoS2 FAILED for ${publisherName}`
        );
      } else if (config.qos === 1) {
        console.log(
          actualTotal < expectedTotal
            ? `QoS1 FAILED for ${publisherName}`
            : `QoS1 PASSED for ${publisherName}`
        );
      } else {
        console.log('QoS0 does not guarantee message delivery.');
      }
    }

    // Cleanup
    console.log('Cleaning up...');
    publishers.forEach(({ client }) => client.end());
    subscribers.forEach(({ client }) => client.end());
    console.log('Test completed.');
  } catch (err) {
    console.error(`An error occurred: ${err.message}`);
    process.exit(1);
  }
};

main().catch((err) => {
  console.error(`Unexpected error: ${err.message}`);
  process.exit(1);
});
