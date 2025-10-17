import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should discard existing session on clean start #C0000060', async function () {
    this.timeout(15000);
    const clientId = `clean_start_${Date.now()}`;
    const topic = `test/clean/start/${Date.now()}`;

    const client1 = createMqttClient(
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
    await waitForConnection(client1);
    await client1.subscribe(topic, { qos: 1 });
    await client1.end(false); // Disconnect but keep session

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
    await publisher.publish(topic, 'queued message', { qos: 1 });
    await publisher.end();

    await sleep(1000);

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: true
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
      'Should not receive queued message after clean start'
    );

    await client2.end();
  });

  it('Should preserve session when clean start is false #C0000061', async function () {
    this.timeout(15000);
    const clientId = `preserve_session_${Date.now()}`;
    const topic = `test/preserve/session/${Date.now()}`;

    const client1 = createMqttClient(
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
    await publisher.publish(topic, 'preserved message', { qos: 1 });
    await publisher.end();

    await sleep(1000);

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
    let receivedPayload = null;
    client2.on('message', (topic, message) => {
      receivedMessage = true;
      receivedPayload = message.toString();
    });

    await sleep(2000);

    expect(receivedMessage).to.equal(
      true,
      'Should receive queued message when session is preserved'
    );
    expect(receivedPayload).to.equal('preserved message');

    await client2.end();
  });
}
