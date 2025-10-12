import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should deliver message with QoS 0 #C0000003', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/qos0/${Date.now()}`;
    await client.subscribe(topic, { qos: 0 });

    const messagePromise = waitForMessage(client, topic);
    await client.publish(topic, 'QoS 0 test', { qos: 0 });

    const received = await messagePromise;
    expect(received).to.equal('QoS 0 test');
    await client.end();
  });

  it('Should deliver message with QoS 1 #C0000004', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/qos1/${Date.now()}`;
    await client.subscribe(topic, { qos: 1 });

    const messagePromise = waitForMessage(client, topic);
    await client.publish(topic, 'QoS 1 test', { qos: 1 });

    const received = await messagePromise;
    expect(received).to.equal('QoS 1 test');
    await client.end();
  });

  it('Should deliver message with QoS 2 #C0000005', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/qos2/${Date.now()}`;
    await client.subscribe(topic, { qos: 2 });

    const messagePromise = waitForMessage(client, topic);
    await client.publish(topic, 'QoS 2 test', { qos: 2 });

    const received = await messagePromise;
    expect(received).to.equal('QoS 2 test');
    await client.end();
  });
}
