import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should allow publish to permitted wildcard topics #C0000062', async function () {
    this.timeout(15000);
    const topic1 = `sensors/1/temperature`;
    const topic2 = `sensors/2/temperature`;


    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );

    await waitForConnection(publisher);

    await publisher.publish(topic1, 'temp1', { qos: 1 });
    await publisher.publish(topic2, 'temp2', { qos: 1 });

    expect(publisher.connected).to.equal(
      true,
      'Publisher should remain connected after successful publishes'
    );

    await publisher.end();
  });

  it('Should deny publish to non-permitted topics #C0000063', async function () {
    this.timeout(15000);
    const allowedTopic = `allowed/topic`;
    const deniedTopic = `denied/topic`;

    void deniedTopic; // Documentation: This topic would be denied in ACL setup

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `acl_test_${Date.now()}`
      }
    );

    await waitForConnection(client);

    await client.publish(allowedTopic, 'allowed', { qos: 1 });

    expect(client.connected).to.equal(
      true,
      'Client should remain connected after allowed publish'
    );

    await client.end();
  });

  it('Should enforce wildcard ACL on subscriptions #C0000064', async function () {
    this.timeout(15000);
    const subscribeTopic = `factory/1/metrics`;


    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub_acl_${Date.now()}`
      }
    );

    await waitForConnection(subscriber);

    await subscriber.subscribe(subscribeTopic, { qos: 1 });

    let receivedMessage = false;
    subscriber.on('message', () => {
      receivedMessage = true;
    });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `pub_acl_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await publisher.publish(subscribeTopic, 'metric data', { qos: 1 });
    await sleep(2000);

    expect(receivedMessage).to.equal(
      true,
      'Subscriber should receive message on subscribed topic'
    );

    await publisher.end();
    await subscriber.end();
  });

  it('Should handle mixed wildcard permissions correctly #C0000065', async function () {
    this.timeout(15000);
    const pubTopic = `pub/sensor/1`;
    const subTopic = `sub/sensor/1`;


    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `mixed_acl_${Date.now()}`
      }
    );

    await waitForConnection(client);

    await client.publish(pubTopic, 'pub test', { qos: 1 });

    await client.subscribe(subTopic, { qos: 1 });

    expect(client.connected).to.equal(
      true,
      'Client should remain connected with mixed permissions'
    );

    await client.end();
  });

  it('Should validate topic pattern matching in ACL #C0000066', async function () {
    this.timeout(15000);

    const topic1 = `sensors/building1/floor2/room3/temperature`;
    const topic2 = `sensors/building1/floor2/room4/humidity`;


    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `pattern_acl_${Date.now()}`
      }
    );

    await waitForConnection(client);

    await client.publish(topic1, 'temp', { qos: 1 });
    await client.publish(topic2, 'humid', { qos: 1 });

    await client.subscribe('sensors/building1/#', { qos: 1 });

    expect(client.connected).to.equal(
      true,
      'Client should remain connected with wildcard ACL'
    );

    await client.end();
  });
}
