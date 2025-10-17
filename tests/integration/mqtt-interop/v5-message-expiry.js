import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should expire queued messages #C0000034', async function () {
    this.timeout(20000);
    const topic = `test/message/expiry/${Date.now()}`;
    const clientId = `expiry_${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false
      }
    );
    await waitForConnection(client1);
    await client1.subscribe(topic, { qos: 1 });
    await client1.end(false);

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
    await publisher.publish(topic, 'expiring msg', {
      qos: 1,
      properties: { messageExpiryInterval: 3 }
    });
    await publisher.end();

    await sleep(5000);

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false
      }
    );
    await waitForConnection(client2);

    let receivedMessage = false;
    client2.on('message', () => {
      receivedMessage = true;
    });

    await sleep(2000);
    expect(receivedMessage).to.equal(
      false,
      'Should not receive expired message'
    );
    await client2.end();
  });
}
