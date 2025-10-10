/* eslint-disable no-console */
import * as chai from 'chai';
import mqtt from 'mqtt';
import { unwrap } from '../../common/helper.js';

const expect = chai.expect;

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
      console.warn(
        `✗ Persistent session mismatch: expected ${shouldBePersistent}`
      );
      this.validations.persistentSession.push({
        status: 'fail',
        expected: shouldBePersistent,
        actual: !shouldBePersistent
      });
      return false;
    } catch (error) {
      console.error('Persistent session validation error:', error.message);
      return false;
    }
  }

  printValidationSummary() {
    console.log('\n===== Protocol Feature Validation Summary =====');
    const categories = {
      sessionExpiry: 'Session Expiry',
      receiveMaximum: 'Receive Maximum',
      persistentSession: 'Persistent Session'
    };

    Object.entries(categories).forEach(([key, label]) => {
      const validations = this.validations[key];
      if (validations.length > 0) {
        const passed = validations.filter((v) => v.status === 'pass').length;
        const failed = validations.filter((v) => v.status === 'fail').length;
        console.log(
          `${label}: ${passed} passed, ${failed} failed (${validations.length} total)`
        );
      }
    });
    console.log('=============================================\n');
  }
}

class ConnectionTracker {
  constructor() {
    this.history = [];
    this.errors = [];
    this.reconnections = 0;
  }

  trackConnection(clientId, state) {
    this.history.push({
      clientId,
      state,
      timestamp: new Date().toISOString()
    });
  }

  trackError(clientId, error, context) {
    this.errors.push({
      clientId,
      error: error.message || error,
      context,
      timestamp: new Date().toISOString()
    });
    console.error(
      `[${clientId}] Error in ${context}: ${error.message || error}`
    );
  }

  trackReconnection(clientId) {
    this.reconnections++;
    console.log(`[${clientId}] Reconnection attempt #${this.reconnections}`);
  }

  getConnectionHistory(clientId) {
    return this.history.filter((entry) => entry.clientId === clientId);
  }

  printSummary() {
    console.log('\n===== Connection Tracker Summary =====');
    console.log(`Total reconnection attempts: ${this.reconnections}`);
    console.log(`Total errors logged: ${this.errors.length}`);

    if (this.errors.length > 0) {
      console.log('\nRecent errors:');
      this.errors.slice(-5).forEach((err) => {
        console.log(
          `  - [${err.clientId}] ${err.context}: ${err.error} (${err.timestamp})`
        );
      });
    }
    console.log('=====================================\n');
  }
}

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
      clean: !isSubscriber,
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
    cleanSession: !isSubscriber,
    protocolVersion: protocolVersion === 3 ? 3 : 4
  };
}

async function testBrokerConnectivity(
  brokerUrl,
  username,
  password,
  protocolVersion
) {
  console.log('Testing broker connectivity...');
  return new Promise((resolve, reject) => {
    const testClient = mqtt.connect(brokerUrl, {
      clientId: `test-broker-${Date.now()}`,
      username,
      password,
      protocolVersion,
      clean: true,
      connectTimeout: 10000
    });

    const timeout = setTimeout(() => {
      testClient.end(true);
      reject(new Error('Broker connectivity test timeout'));
    }, 30000);

    testClient.on('connect', () => {
      clearTimeout(timeout);
      console.log('✓ Broker connectivity test passed');
      testClient.end(true, {}, () => resolve());
    });

    testClient.on('error', (err) => {
      clearTimeout(timeout);
      testClient.end(true);
      reject(new Error(`Broker connectivity test failed: ${err.message}`));
    });
  });
}

async function subscribeWithRetry(
  client,
  topic,
  options,
  clientId,
  maxRetries = 3,
  delay = 2000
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

export default function testInflightMqtt() {
  async function runInflightTest(testConfig) {
    const {
      topic,
      sessionExpiry,
      numPublishers,
      numSubscribers,
      maxInflight,
      qos,
      numMessages,
      storeQoS0,
      protocolVersion,
      validateProtocolFeatures
    } = testConfig;

    const mqttUrl = this.mqttUrl;

    const { authenticate } = await import(
      '../../src/integration/handlers/keycloak.js'
    );
    const { Account } = await import(
      '../../src/integration/handlers/Account.js'
    );

    const token = await authenticate(this.url);
    const accHandler = new Account(this.url, token);

    const publisherAccounts = [];
    for (let i = 0; i < numPublishers; i++) {
      const username = unwrap(`inflight-pub-{create_randint}-${i}`);
      const acc = await accHandler.createAccount(username);
      expect(acc.status).to.equal(200);
      publisherAccounts.push({
        username: acc.data.data.accountCreate.account.username,
        password: acc.data.data.accountCreate.password
      });
    }

    const subscriberAccounts = [];
    for (let i = 0; i < numSubscribers; i++) {
      const username = unwrap(`inflight-sub-{create_randint}-${i}`);
      const acc = await accHandler.createAccount(username);
      expect(acc.status).to.equal(200);
      subscriberAccounts.push({
        username: acc.data.data.accountCreate.account.username,
        password: acc.data.data.accountCreate.password
      });
    }

    await accHandler.wait(5);

    const accounts = await accHandler.getAllAccounts();
    for (const pub of publisherAccounts) {
      const accId = accHandler.getAccountID(accounts, pub.username);
      const res = await accHandler.accountAddRules(
        accId,
        '#',
        'publishSubscribe'
      );
      expect(res.status).to.equal(200);
    }
    for (const sub of subscriberAccounts) {
      const accId = accHandler.getAccountID(accounts, sub.username);
      const res = await accHandler.accountAddRules(
        accId,
        '#',
        'publishSubscribe'
      );
      expect(res.status).to.equal(200);
    }

    await accHandler.wait(5);

    const protocolValidator = new ProtocolValidator(protocolVersion);
    const connectionTracker = new ConnectionTracker();

    console.log('\n=== Testing Broker Connectivity ===');
    await testBrokerConnectivity(
      mqttUrl,
      publisherAccounts[0].username,
      publisherAccounts[0].password,
      protocolVersion
    );

    console.log(`\n===== MQTT Inflight Message Delivery Test =====`);
    console.log(`Protocol: ${protocolValidator.getProtocolName()}`);
    console.log(`Protocol Version Number: ${protocolVersion}`);
    console.log(
      `Protocol Feature Validation: ${
        validateProtocolFeatures ? 'Enabled' : 'Disabled'
      }`
    );
    console.log(`\nTest Configuration:
      - Broker: ${mqttUrl}
      - Topic: ${topic}
      - Session Expiry Interval: ${sessionExpiry} seconds
      - Number of Publishers: ${numPublishers}
      - Number of Subscribers: ${numSubscribers}
      - Max Inflight: ${maxInflight}
      - QoS: ${qos}
      - Messages per Publisher: ${numMessages}
      - Store QoS 0: ${storeQoS0}
      - Persistent Session: Enabled (clean: false)
      - Expected Messages per Subscriber: ${numPublishers * numMessages}
      - Total Expected Received Messages: ${
        numPublishers * numMessages * numSubscribers
      }\n`);

    const duplicateMessageIds = new Set();
    const messageReceiveCount = new Map();
    const publishers = [];
    const subscribers = [];
    const sentMessagesByPublisher = {};
    const receivedMessagesBySubscriber = {};
    const subscriberClientIds = [];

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

    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i + 1}`;
      const subAccount = subscriberAccounts[i];
      const subOptions = createConnectionOptions({
        clientId: clientIdSub,
        username: subAccount.username,
        password: subAccount.password,
        protocolVersion,
        isSubscriber: true,
        sessionExpiry,
        maxInflight
      });
      const subscriber = mqtt.connect(mqttUrl, subOptions);
      subscribers.push(subscriber);
      subscriberClientIds.push(clientIdSub);
      receivedMessagesBySubscriber[clientIdSub] = new Set();

      subscriber.on('connect', async () => {
        console.log(`Subscriber ${clientIdSub} connected`);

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
              subscribeOptions.nl = true;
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

    for (let i = 0; i < numPublishers; i++) {
      const pubAccount = publisherAccounts[i];
      const clientIdPub = `publisher-${i}-${Math.random()
        .toString(16)
        .slice(3)}`;
      const pubOptions = createConnectionOptions({
        clientId: clientIdPub,
        username: pubAccount.username,
        password: pubAccount.password,
        protocolVersion,
        isSubscriber: false,
        sessionExpiry: 0,
        maxInflight: 0
      });
      const publisher = mqtt.connect(mqttUrl, pubOptions);
      publishers.push(publisher);
      sentMessagesByPublisher[clientIdPub] = [];

      publisher.on('connect', () => {
        console.log(`Publisher ${clientIdPub} connected`);

        if (validateProtocolFeatures) {
          protocolValidator.validatePersistentSession(publisher, false);
        }
      });

      attachEventListeners(publisher, 'Publisher', clientIdPub);
    }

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

    console.log('Simulating all subscribers offline...');
    await Promise.all(
      subscribers.map(
        (sub) => new Promise((resolve) => sub.end(false, {}, resolve))
      )
    );
    console.log('All subscribers disconnected');

    console.log('Waiting to confirm subscribers are offline...');
    await new Promise((resolve) => setTimeout(resolve, 8000));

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

    console.log('Waiting for messages to be queued...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    console.log('Reconnecting subscribers...');
    const newSubscribers = [];
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i + 1}`;
      const subAccount = subscriberAccounts[i];
      const subOptions = createConnectionOptions({
        clientId: clientIdSub,
        username: subAccount.username,
        password: subAccount.password,
        protocolVersion,
        isSubscriber: true,
        sessionExpiry,
        maxInflight
      });
      const newSubscriber = mqtt.connect(mqttUrl, subOptions);
      newSubscribers.push(newSubscriber);
      receivedMessagesBySubscriber[clientIdSub] = new Set();

      newSubscriber.on('connect', async () => {
        console.log(`Subscriber ${clientIdSub} reconnected`);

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

    console.log('Waiting for queued messages to be delivered...');
    const waitTime = Math.max(
      30000,
      numMessages * numPublishers * numSubscribers * 50
    );
    await new Promise((resolve) => setTimeout(resolve, waitTime));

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
          } messages, received ${totalReceived} within ${Math.ceil(
            (waitTime + 180000) / 1000
          )} seconds`
        );
        if (totalReceived === 0) {
          console.warn('No messages received, retrying publish...');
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
    }, waitTime + 180000);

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

        console.log('All connections closed');
      } catch (err) {
        console.error('Error closing connections:', err.message);
      }
    }

    const totalReceived = Object.values(receivedMessagesBySubscriber).reduce(
      (sum, messages) => sum + messages.size,
      0
    );
    const expectedTotal = totalMessages * numSubscribers;

    console.log(
      `\nTest Result: ${totalReceived}/${expectedTotal} messages received`
    );
    expect(totalReceived).to.equal(
      expectedTotal,
      'All messages should be delivered to all subscribers'
    );
  }

  it('Should deliver all inflight messages with QoS 1', async function () {
    this.timeout(300000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/qos1',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 1,
      numMessages: 10,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should deliver all inflight messages with QoS 2', async function () {
    this.timeout(300000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/qos2',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 2,
      numMessages: 10,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should deliver messages with short session expiry (30s)', async function () {
    this.timeout(300000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/short-session',
      sessionExpiry: 30,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 2,
      numMessages: 10,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should deliver messages with long session expiry (300s)', async function () {
    this.timeout(360000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/long-session',
      sessionExpiry: 300,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 2,
      numMessages: 10,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle low message volume scenarios', async function () {
    this.timeout(240000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/low-volume',
      sessionExpiry: 60,
      numPublishers: 1,
      numSubscribers: 2,
      maxInflight: 2,
      qos: 2,
      numMessages: 5,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle medium message volume scenarios', async function () {
    this.timeout(420000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/medium-volume',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 2,
      numMessages: 20,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle high message volume scenarios', async function () {
    this.timeout(900000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/high-volume',
      sessionExpiry: 60,
      numPublishers: 3,
      numSubscribers: 5,
      maxInflight: 2,
      qos: 2,
      numMessages: 50,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle low maxInflight value (1)', async function () {
    this.timeout(720000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/low-maxinflight',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 1,
      qos: 2,
      numMessages: 20,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle high maxInflight value (10)', async function () {
    this.timeout(600000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/high-maxinflight',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 10,
      qos: 2,
      numMessages: 20,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle many subscribers (10)', async function () {
    this.timeout(480000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/many-subscribers',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 10,
      maxInflight: 2,
      qos: 2,
      numMessages: 10,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle single subscriber scenario', async function () {
    this.timeout(360000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/single-subscriber',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 1,
      maxInflight: 2,
      qos: 2,
      numMessages: 20,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should deliver messages using MQTT v3.1.1 protocol', async function () {
    this.timeout(300000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/mqtt-v3',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 2,
      numMessages: 10,
      storeQoS0: true,
      protocolVersion: 4,
      validateProtocolFeatures: false
    });
  });

  it('Should deliver messages using MQTT v5 with QoS 1', async function () {
    this.timeout(360000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/mqtt-v5-qos1',
      sessionExpiry: 60,
      numPublishers: 2,
      numSubscribers: 3,
      maxInflight: 2,
      qos: 1,
      numMessages: 15,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle heavy load scenario', async function () {
    this.timeout(1080000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/heavy-load',
      sessionExpiry: 120,
      numPublishers: 5,
      numSubscribers: 8,
      maxInflight: 5,
      qos: 2,
      numMessages: 30,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });

  it('Should handle QoS 1 with high message volume', async function () {
    this.timeout(1200000);
    await runInflightTest.call(this, {
      topic: 'test/inflight/qos1-many-messages',
      sessionExpiry: 60,
      numPublishers: 3,
      numSubscribers: 5,
      maxInflight: 10,
      qos: 1,
      numMessages: 100,
      storeQoS0: true,
      protocolVersion: 5,
      validateProtocolFeatures: true
    });
  });
}
