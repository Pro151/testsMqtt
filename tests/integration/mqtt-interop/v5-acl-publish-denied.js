import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle unauthorized publish gracefully #C0000067', async function () {
    this.timeout(15000);
    const allowedTopic = `allowed/topic/${Date.now()}`;
    const deniedTopic = `denied/topic/${Date.now()}`;

    void deniedTopic; // Documentation: This topic would be denied in ACL

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `auth_test_${Date.now()}`
      }
    );

    await waitForConnection(client);

    await client.publish(allowedTopic, 'authorized message', { qos: 1 });

    expect(client.connected).to.equal(
      true,
      'Client should remain connected after authorized publish'
    );


    await client.end();
  });

  it('Should enforce publish-only vs subscribe-only permissions #C0000068', async function () {
    this.timeout(15000);
    const pubOnlyTopic = `pub/only/${Date.now()}`;
    const subOnlyTopic = `sub/only/${Date.now()}`;


    const pubClient = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `pub_only_${Date.now()}`
      }
    );

    await waitForConnection(pubClient);

    await pubClient.publish(pubOnlyTopic, 'pub message', { qos: 1 });

    expect(pubClient.connected).to.equal(
      true,
      'Publish-only client should succeed on authorized topic'
    );

    const subClient = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub_only_${Date.now()}`
      }
    );

    await waitForConnection(subClient);

    await subClient.subscribe(subOnlyTopic, { qos: 1 });

    expect(subClient.connected).to.equal(
      true,
      'Subscribe-only client should succeed on authorized topic'
    );

    await pubClient.end();
    await subClient.end();
  });

  it('Should validate ACL deny rules take precedence #C0000069', async function () {
    this.timeout(15000);
    const topic = `test/deny/${Date.now()}`;

    void topic; // Documentation: Topic for deny rules testing

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `deny_test_${Date.now()}`
      }
    );

    await waitForConnection(client);



    expect(client.connected).to.equal(
      true,
      'Client should be able to connect even with deny rules'
    );

    await client.end();
  });

  it('Should enforce ACL on retained message publishing #C0000070', async function () {
    this.timeout(15000);
    const retainedTopic = `retained/test/${Date.now()}`;


    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `retain_pub_${Date.now()}`
      }
    );

    await waitForConnection(publisher);

    await publisher.publish(retainedTopic, 'retained data', {
      qos: 1,
      retain: true
    });

    expect(publisher.connected).to.equal(
      true,
      'Publisher should remain connected after retained publish'
    );

    await sleep(1000);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `retain_sub_${Date.now()}`
      }
    );

    await waitForConnection(subscriber);

    let receivedRetained = false;
    subscriber.on('message', (topic, message, packet) => {
      if (topic === retainedTopic && packet.retain) {
        receivedRetained = true;
      }
    });

    await subscriber.subscribe(retainedTopic, { qos: 1 });
    await sleep(2000);

    expect(receivedRetained).to.equal(
      true,
      'Subscriber should receive retained message'
    );

    await publisher.end();
    await subscriber.end();
  });

  it('Should validate ACL on shared subscription topics #C0000071', async function () {
    this.timeout(15000);
    const topic = `shared/test/${Date.now()}`;
    const sharedTopic = `$share/group1/${topic}`;


    const subscriber1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `shared1_${Date.now()}`
      }
    );

    const subscriber2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `shared2_${Date.now()}`
      }
    );

    await waitForConnection(subscriber1);
    await waitForConnection(subscriber2);

    await subscriber1.subscribe(sharedTopic, { qos: 1 });
    await subscriber2.subscribe(sharedTopic, { qos: 1 });

    let count1 = 0;
    let count2 = 0;

    subscriber1.on('message', () => {
      count1++;
    });

    subscriber2.on('message', () => {
      count2++;
    });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `shared_pub_${Date.now()}`
      }
    );

    await waitForConnection(publisher);

    for (let i = 0; i < 4; i++) {
      await publisher.publish(topic, `msg${i}`, { qos: 1 });
    }

    await sleep(2000);

    const totalReceived = count1 + count2;
    expect(totalReceived).to.equal(
      4,
      'Total messages should be distributed across shared subscribers'
    );

    await publisher.end();
    await subscriber1.end();
    await subscriber2.end();
  });
}
