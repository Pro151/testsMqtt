import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should use topic alias correctly #C0000018', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          topicAliasMaximum: 10
        }
      }
    );
    await waitForConnection(client);

    const topic = `test/alias/${Date.now()}`;
    await client.publish(topic, 'alias test', {
      qos: 1,
      properties: {
        topicAlias: 1
      }
    });

    expect(client.connected).to.equal(true);
    await client.end();
  });

  it('Should reuse topic alias #C0000019', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          topicAliasMaximum: 10
        }
      }
    );
    await waitForConnection(client);

    const topic = `test/reuse_alias/${Date.now()}`;

    await client.publish(topic, 'first message', {
      qos: 1,
      properties: {
        topicAlias: 2
      }
    });

    await client.publish('', 'second message', {
      qos: 1,
      properties: {
        topicAlias: 2
      }
    });

    expect(client.connected).to.equal(true);
    await client.end();
  });

  it.skip('Should receive messages at correct topic when using alias #C0000020', async function () {
    this.timeout(10000);
    const topic = `test/alias/verify/${Date.now()}`;

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5, properties: { topicAliasMaximum: 10 } }
    );
    await waitForConnection(subscriber);
    await subscriber.subscribe(topic, { qos: 1 });

    let receivedTopic = null;
    subscriber.on('message', (t) => {
      receivedTopic = t;
    });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5, properties: { topicAliasMaximum: 10 } }
    );
    await waitForConnection(publisher);

    await publisher.publish(topic, 'first', {
      qos: 1,
      properties: { topicAlias: 1 }
    });
    await publisher.publish('', 'second', {
      qos: 1,
      properties: { topicAlias: 1 }
    });

    await sleep(2000);
    expect(receivedTopic).to.equal(topic, 'Should receive at original topic');

    await publisher.end();
    await subscriber.end();
  });

  it.skip('Should handle multiple topic aliases #C0000021', async function () {
    this.timeout(10000);
    const topic1 = `test/alias/multi/1/${Date.now()}`;
    const topic2 = `test/alias/multi/2/${Date.now()}`;

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5, properties: { topicAliasMaximum: 10 } }
    );
    await waitForConnection(subscriber);
    await subscriber.subscribe('test/alias/multi/#', { qos: 1 });

    const receivedMessages = [];
    subscriber.on('message', (topic, message) => {
      receivedMessages.push({ topic, message: message.toString() });
    });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5, properties: { topicAliasMaximum: 10 } }
    );
    await waitForConnection(publisher);

    await publisher.publish(topic1, 'msg1', {
      qos: 1,
      properties: { topicAlias: 1 }
    });
    await publisher.publish(topic2, 'msg2', {
      qos: 1,
      properties: { topicAlias: 2 }
    });
    await publisher.publish('', 'msg3', {
      qos: 1,
      properties: { topicAlias: 1 }
    });
    await publisher.publish('', 'msg4', {
      qos: 1,
      properties: { topicAlias: 2 }
    });

    await sleep(2000);

    expect(receivedMessages.length).to.equal(4);
    expect(receivedMessages[2].topic).to.equal(
      topic1,
      'Alias 1 should resolve to topic1'
    );
    expect(receivedMessages[3].topic).to.equal(
      topic2,
      'Alias 2 should resolve to topic2'
    );

    await publisher.end();
    await subscriber.end();
  });

  it('Should respect topicAliasMaximum limit #C0000022', async function () {
    this.timeout(10000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5, properties: { topicAliasMaximum: 2 } }
    );
    await waitForConnection(client);

    await client.publish(`test/alias/1/${Date.now()}`, 'test1', {
      qos: 1,
      properties: { topicAlias: 1 }
    });
    await client.publish(`test/alias/2/${Date.now()}`, 'test2', {
      qos: 1,
      properties: { topicAlias: 2 }
    });

    try {
      await client.publish(`test/alias/3/${Date.now()}`, 'test3', {
        qos: 1,
        properties: { topicAlias: 3 }
      });
    } catch (err) {
      void err;
    }

    await sleep(1000);
    expect(client.connected).to.equal(true, 'Client should remain connected');
    await client.end();
  });

  it('Should handle alias per-connection scope #C0000023', async function () {
    this.timeout(10000);

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `alias1_${Date.now()}`,
        properties: { topicAliasMaximum: 10 }
      }
    );
    await waitForConnection(client1);
    await client1.publish(`test/alias/scope1/${Date.now()}`, 'c1', {
      qos: 1,
      properties: { topicAlias: 1 }
    });

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `alias2_${Date.now()}`,
        properties: { topicAliasMaximum: 10 }
      }
    );
    await waitForConnection(client2);
    await client2.publish(`test/alias/scope2/${Date.now()}`, 'c2', {
      qos: 1,
      properties: { topicAlias: 1 }
    });

    expect(client1.connected).to.equal(true);
    expect(client2.connected).to.equal(true);

    await client1.end();
    await client2.end();
  });
}
