import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should downgrade QoS when subscription QoS < publish QoS (QoS 2->1) #C0000052', async function () {
    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `qos_downgrade_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    const topic = `test/qos/downgrade/${Date.now()}`;

    let receivedQos = null;
    subscriber.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedQos = packet.qos;
      }
    });

    await subscriber.subscribe(topic, { qos: 1 });
    const messagePromise = waitForMessage(subscriber, topic);

    await publisher.publish(topic, 'downgrade test', { qos: 2 });

    const received = await messagePromise;
    expect(received).to.equal('downgrade test');
    expect(receivedQos).to.equal(
      1,
      'Message should be downgraded to subscription QoS 1'
    );

    await publisher.end();
    await subscriber.end();
  });

  it('Should downgrade QoS when subscription QoS < publish QoS (QoS 2->0) #C0000053', async function () {
    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `qos_downgrade2_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    const topic = `test/qos/downgrade2/${Date.now()}`;

    let receivedQos = null;
    subscriber.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedQos = packet.qos;
      }
    });

    await subscriber.subscribe(topic, { qos: 0 });
    const messagePromise = waitForMessage(subscriber, topic);

    await publisher.publish(topic, 'downgrade test', { qos: 2 });

    const received = await messagePromise;
    expect(received).to.equal('downgrade test');
    expect(receivedQos).to.equal(
      0,
      'Message should be downgraded to subscription QoS 0'
    );

    await publisher.end();
    await subscriber.end();
  });

  it('Should downgrade QoS when subscription QoS < publish QoS (QoS 1->0) #C0000054', async function () {
    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `qos_downgrade3_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    const topic = `test/qos/downgrade3/${Date.now()}`;

    let receivedQos = null;
    subscriber.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedQos = packet.qos;
      }
    });

    await subscriber.subscribe(topic, { qos: 0 });
    const messagePromise = waitForMessage(subscriber, topic);

    await publisher.publish(topic, 'downgrade test', { qos: 1 });

    const received = await messagePromise;
    expect(received).to.equal('downgrade test');
    expect(receivedQos).to.equal(
      0,
      'Message should be downgraded to subscription QoS 0'
    );

    await publisher.end();
    await subscriber.end();
  });
}
