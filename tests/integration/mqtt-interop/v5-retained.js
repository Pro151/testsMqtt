import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should handle retained messages with message expiry #C0000032', async function () {
    this.timeout(15000);
    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `pub_${Date.now()}`
      }
    );
    await waitForConnection(publisher);

    const topic = `test/retained/expiry/${Date.now()}`;
    await publisher.publish(topic, 'expiring message', {
      qos: 1,
      retain: true,
      properties: { messageExpiryInterval: 5 }
    });
    await publisher.end();

    await sleep(6000);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub_${Date.now()}`
      }
    );
    await waitForConnection(subscriber);

    let receivedMessage = false;
    subscriber.on('message', (t) => {
      if (t === topic) {
        receivedMessage = true;
      }
    });

    await subscriber.subscribe(topic, { qos: 1 });
    await sleep(2000);

    expect(receivedMessage).to.equal(false);
    await subscriber.end();
  });
}
