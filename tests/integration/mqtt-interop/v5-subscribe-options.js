import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle noLocal subscribe option #C0000036', async function () {
    this.timeout(10000);
    const topic = `test/subscribe/nolocal/${Date.now()}`;
    const clientId = `nolocal_${Date.now()}`;

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId
      }
    );
    await waitForConnection(client);

    await client.subscribe(topic, { qos: 1, nl: true });

    let receivedOwnMessage = false;
    client.on('message', () => {
      receivedOwnMessage = true;
    });

    await client.publish(topic, 'own message', { qos: 1 });
    await sleep(2000);

    expect(receivedOwnMessage).to.equal(
      false,
      'Should not receive own message with noLocal'
    );
    await client.end();
  });

  it.skip('Should handle retainAsPublished option #C0000037', async function () {
    this.timeout(10000);
    const topic = `test/subscribe/rap/${Date.now()}`;

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(publisher);
    await publisher.publish(topic, 'retained', { qos: 1, retain: true });
    await publisher.end();

    await sleep(1000);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(subscriber);

    let retainFlag = null;
    subscriber.on('message', (t, m, packet) => {
      if (t === topic) {
        retainFlag = packet.retain;
      }
    });

    await subscriber.subscribe(topic, { qos: 1, rap: true });
    await sleep(2000);

    expect(retainFlag).to.equal(
      true,
      'Should preserve retain flag with retainAsPublished'
    );
    await subscriber.end();
  });
}
