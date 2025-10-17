import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage,
  sleep
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should receive retained message on subscribe #C0000021', async function () {
    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `pub_${Date.now()}`
      }
    );
    await waitForConnection(publisher);

    const topic = `test/retained/${Date.now()}`;
    await publisher.publish(topic, 'retained message', {
      qos: 1,
      retain: true
    });
    await publisher.end();

    await sleep(1000);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `sub_${Date.now()}`
      }
    );
    await waitForConnection(subscriber);

    const messagePromise = waitForMessage(subscriber, topic);
    await subscriber.subscribe(topic, { qos: 1 });

    const received = await messagePromise;
    expect(received).to.equal('retained message');
    await subscriber.end();
  });

  it('Should clear retained message with empty payload #C0000022', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/retained/clear/${Date.now()}`;
    await client.publish(topic, 'test', { qos: 1, retain: true });
    await client.publish(topic, '', { qos: 1, retain: true });

    await client.end();
  });
}
