/* eslint-disable no-console */
import mqtt from 'mqtt';
import { createInterface } from 'readline/promises';
import { v4 as uuidv4 } from 'uuid';

const rl = createInterface({
  input: process.stdin,
  output: process.stdout
});

// Function to prompt user for input
const prompt = async (question) => await rl.question(question);

// Global counters for message validation
let messagesSent = 0;
let messagesReceived = new Set(); // Track unique message IDs to handle duplicates

// Callback functions for MQTT clients
const setupClient = (
  clientName,
  config,
  subscribe = false,
  persistent = false
) => {
  const clientId = persistent
    ? `OfflineClient_${config.offlineClientId}`
    : `${clientName}_${uuidv4()}`;
  const options = {
    clientId,
    protocolVersion: 4,
    keepalive: 60, // Increase keep-alive to 60 seconds
    reconnectPeriod: 0, // Disable auto-reconnect to avoid infinite loop
    clean: !persistent // Persistent session for offline client
  };

  // Add credentials if provided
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
    if (subscribe) {
      client.subscribe(
        config.topic,
        { qos: parseInt(config.qos) },
        (err, granted) => {
          if (err) {
            console.error(`${clientName} subscription error: ${err.message}`);
            client.end();
            process.exit(1);
          }
          const grantedQoS = granted[0].qos;
          if (grantedQoS > 2) {
            console.error(
              `${clientName} subscription failed: Broker returned invalid QoS ${grantedQoS} for topic ${config.topic} (likely a permission issue)`
            );
            console.error(
              `Check broker ACL to ensure user '${
                config.username || 'anonymous'
              }' has 'read' permission for topic '${config.topic}'`
            );
            client.end();
            process.exit(1);
          }
          console.log(
            `${clientName} subscribed to ${config.topic} (QoS: ${grantedQoS})`
          );
        }
      );
    }
  });

  client.on('message', (topic, message) => {
    const messageStr = message.toString();
    const messageId = messageStr.split(' (ID: ')[1]?.split(')')[0];
    if (messageId && !messagesReceived.has(messageId)) {
      messagesReceived.add(messageId);
      console.log(
        `${clientName} received: ${messageStr} on topic ${topic} at ${new Date().toISOString()}`
      );
    }
  });

  client.on('error', (err) => {
    console.error(`${clientName} error: ${err.message}`);
  });

  client.on('close', () => {
    console.log(`${clientName} connection closed`);
  });

  client.on('offline', () => {
    console.log(`${clientName} went offline`);
  });

  return client;
};

// Get configuration from user
const getUserInput = async () => {
  const config = {};
  config.broker = await prompt('Enter MQTT broker address (e.g., localhost): ');
  config.port = await prompt('Enter MQTT broker port (e.g., 1883): ');
  config.topic = await prompt('Enter topic for messaging (e.g., test/topic): ');
  config.qos = await prompt('Enter QoS level (0, 1, or 2, recommended: 1): ');
  config.numMessages = await prompt(
    'Enter number of messages to send while offline: '
  );
  config.offlineDuration = await prompt(
    'Enter offline duration for offline client (seconds): '
  );
  config.username = await prompt('Enter MQTT username (leave blank if none): ');
  if (config.username) {
    config.password = await prompt('Enter MQTT password: ');
  }
  config.offlineClientId = uuidv4(); // Unique ID for persistent offline client session
  return {
    broker: config.broker,
    port: parseInt(config.port),
    topic: config.topic,
    qos: parseInt(config.qos) || 1, // Default to QoS 1 if invalid
    numMessages: parseInt(config.numMessages),
    offlineDuration: parseInt(config.offlineDuration),
    username: config.username || undefined,
    password: config.password || undefined,
    offlineClientId: config.offlineClientId
  };
};

// Delay function
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Wait for client connection with timeout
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

// Wait for subscription confirmation
/* eslint-disable no-console */
/*const waitForSubscription = (client, clientName, topic, timeout = 5000) => {
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            reject(new Error(`${clientName} failed to confirm subscription to ${topic} within ${timeout / 1000} seconds`));
        }, timeout);

        client.on('subscribe', () => {
            clearTimeout(timeoutId);
            resolve();
        });

        client.on('error', (err) => {
            clearTimeout(timeoutId);
            reject(new Error(`${clientName} subscription error: ${err.message}`));
        });
    });
};*/

// Main test function
const main = async () => {
  try {
    const config = await getUserInput();
    rl.close();

    // Validate inputs
    if (![0, 1, 2].includes(config.qos)) {
      throw new Error(`Invalid QoS level: ${config.qos}. Must be 0, 1, or 2.`);
    }
    if (!config.topic || config.topic.trim() === '') {
      throw new Error('Topic cannot be empty.');
    }
    if (config.numMessages <= 0) {
      throw new Error('Number of messages must be greater than 0.');
    }
    if (config.offlineDuration <= 0) {
      throw new Error('Offline duration must be greater than 0.');
    }

    // Reset counters
    messagesSent = 0;
    messagesReceived.clear();

    // Set up online client (stays connected)
    const onlineClient = setupClient('OnlineClient', config, true);
    await waitForConnection(onlineClient, 'OnlineClient');

    // Set up offline client (will disconnect and reconnect)
    const offlineClient = setupClient('OfflineClient', config, true, true);
    await waitForConnection(offlineClient, 'OfflineClient');

    // Wait briefly to ensure subscriptions are set
    await delay(2000);

    console.log('Disconnecting offline client...');
    offlineClient.end();
    await delay(1000); // Ensure disconnection completes
    console.log('Offline client disconnected.');

    // Online client sends messages while offline client is disconnected
    console.log(`Sending ${config.numMessages} messages from online client...`);
    for (let i = 1; i <= config.numMessages; i++) {
      const messageId = uuidv4();
      const message = `Message ${i} from OnlineClient (ID: ${messageId})`;
      let retries = 3;
      let success = false;

      while (retries > 0 && !success) {
        try {
          await new Promise((resolve, reject) => {
            onlineClient.publish(
              config.topic,
              message,
              { qos: config.qos },
              (err) => {
                if (!err) {
                  console.log(`Sent: ${message}`);
                  messagesSent++;
                  success = true;
                  resolve();
                } else {
                  console.error(
                    `Publish error for message ${i}: ${err.message}`
                  );
                  reject(err);
                }
              }
            );
          });
        } catch (err) {
          retries--;
          if (retries > 0) {
            console.log(
              `Retrying publish for message ${i} (${retries} retries left)...`
            );
            await delay(1000);
          } else {
            throw new Error(
              `Failed to publish message ${i} after 3 retries: ${err.message}`
            );
          }
        }
      }
      await delay(500); // Small delay between messages
    }

    // Wait for the specified offline duration
    console.log(
      `Waiting ${config.offlineDuration} seconds before reconnecting offline client...`
    );
    await delay(config.offlineDuration * 1000);

    // Reconnect offline client
    console.log('Reconnecting offline client...');
    const newOfflineClient = setupClient('OfflineClient', config, true, true);
    await waitForConnection(newOfflineClient, 'OfflineClient');

    // Calculate dynamic observation period (1 second per message, minimum 10 seconds)
    const observationPeriod = Math.max(10000, config.numMessages * 1000);
    console.log(
      `Waiting ${
        observationPeriod / 1000
      } seconds to observe messages received by offline client...`
    );
    await delay(observationPeriod);

    // Validate message counts
    console.log(
      `Validation: Sent ${messagesSent} messages, Received ${messagesReceived.size} messages`
    );
    if (messagesReceived.size === messagesSent) {
      console.log(
        'Test PASSED: All messages sent by OnlineClient were received by OfflineClient.'
      );
    } else {
      console.log(
        'Test FAILED: OfflineClient did not receive all messages sent by OnlineClient.'
      );
    }

    // Cleanup
    console.log('Cleaning up...');
    onlineClient.end();
    newOfflineClient.end();
    console.log('Test completed.');
  } catch (err) {
    console.error(`An error occurred: ${err.message}`);
    process.exit(1);
  }
};

// Run the test
main().catch((err) => {
  console.error(`Unexpected error: ${err.message}`);
  process.exit(1);
});
