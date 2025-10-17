import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  sleep
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should not drop QoS1 messages during session takeover gap (known bug) #C0000046', async function () {
    this.timeout(20000);
    const clientId = `takeover_gap_${Date.now()}`;
    const topic = `test/takeover/gap/${Date.now()}`;
    const messageCount = 10;
    let receivedMessages = [];

    const subscriber1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: { sessionExpiryInterval: 300 }
      }
    );
    await waitForConnection(subscriber1);
    await subscriber1.subscribe(topic, { qos: 1 });

    subscriber1.on('message', (topic, message) => {
      receivedMessages.push(message.toString());
    });

    await sleep(1000);

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(publisher);

    for (let i = 0; i < 5; i++) {
      await publisher.publish(topic, `before-disconnect-${i}`, { qos: 1 });
      await sleep(100);
    }

    await sleep(500);
    const receivedBeforeDisconnect = receivedMessages.length;
    expect(receivedBeforeDisconnect).to.equal(
      5,
      'Should receive all messages before disconnect'
    );

    await subscriber1.end(false);
    await sleep(500);

    const publishPromises = [];
    for (let i = 0; i < messageCount; i++) {
      publishPromises.push(
        publisher.publish(topic, `during-reconnect-${i}`, { qos: 1 })
      );
      if (i === 3) {
        await sleep(100);
      }
    }

    await sleep(100);

    receivedMessages = [];
    const subscriber2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false
      }
    );

    subscriber2.on('message', (topic, message) => {
      receivedMessages.push(message.toString());
    });

    await waitForConnection(subscriber2);
    await Promise.all(publishPromises);
    await sleep(3000);

    await publisher.end();
    await subscriber2.end();

    const receivedCount = receivedMessages.length;
    expect(receivedCount).to.equal(
      messageCount,
      `KNOWN BUG: Expected ${messageCount} messages but got ${receivedCount}. ` +
        `Messages may be dropped during session takeover gap on Mochi-mqtt/COMQTT/LUNS. ` +
        `Missing messages: ${messageCount - receivedCount}`
    );
  });

  it('Should not drop QoS2 messages during session takeover gap (known bug) #C0000047', async function () {
    this.timeout(20000);
    const clientId = `takeover_gap_qos2_${Date.now()}`;
    const topic = `test/takeover/gap/qos2/${Date.now()}`;
    const messageCount = 10;
    let receivedMessages = [];

    const subscriber1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: { sessionExpiryInterval: 300 }
      }
    );
    await waitForConnection(subscriber1);
    await subscriber1.subscribe(topic, { qos: 2 });

    subscriber1.on('message', (topic, message) => {
      receivedMessages.push(message.toString());
    });

    await sleep(1000);

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(publisher);

    for (let i = 0; i < 5; i++) {
      await publisher.publish(topic, `before-disconnect-${i}`, { qos: 2 });
      await sleep(100);
    }

    await sleep(500);
    const receivedBeforeDisconnect = receivedMessages.length;
    expect(receivedBeforeDisconnect).to.equal(
      5,
      'Should receive all messages before disconnect'
    );

    await subscriber1.end(false);
    await sleep(500);

    const publishPromises = [];
    for (let i = 0; i < messageCount; i++) {
      publishPromises.push(
        publisher.publish(topic, `during-reconnect-${i}`, { qos: 2 })
      );
      if (i === 3) {
        await sleep(100);
      }
    }

    await sleep(100);

    receivedMessages = [];
    const subscriber2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false
      }
    );

    subscriber2.on('message', (topic, message) => {
      receivedMessages.push(message.toString());
    });

    await waitForConnection(subscriber2);
    await Promise.all(publishPromises);
    await sleep(3000);

    await publisher.end();
    await subscriber2.end();

    const receivedCount = receivedMessages.length;
    expect(receivedCount).to.equal(
      messageCount,
      `KNOWN BUG: Expected ${messageCount} messages but got ${receivedCount}. ` +
        `Messages may be dropped during session takeover gap on Mochi-mqtt/COMQTT/LUNS. ` +
        `Missing messages: ${messageCount - receivedCount}`
    );
  });
}
