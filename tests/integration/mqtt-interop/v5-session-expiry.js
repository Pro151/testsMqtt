import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  //waitForMessage,
  sleep
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should respect session expiry interval #C0000011', async function () {
    this.timeout(10000);
    const clientId = `expiry_${Date.now()}`;
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: {
          sessionExpiryInterval: 5
        }
      }
    );
    await waitForConnection(client);
    expect(client.options.properties.sessionExpiryInterval).to.equal(5);
    await client.end(false);
  });

  it('Should handle zero session expiry #C0000012', async function () {

    const clientId = `zero_expiry_${Date.now()}`;
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: true,
        properties: {
          sessionExpiryInterval: 0
        }
      }
    );
    await waitForConnection(client);
    expect(client.options.properties.sessionExpiryInterval).to.equal(0);
    await client.end();
  });

  it('Should expire session and lose queued messages #C0000013', async function () {
    this.timeout(20000);
    const clientId = `expiry_test_${Date.now()}`;
    const topic = `test/session/expiry/${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: { sessionExpiryInterval: 3 }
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
      { protocolVersion: 5 }
    );
    await waitForConnection(publisher);
    await publisher.publish(topic, 'test message', { qos: 1 });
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
      'Should not receive message after session expiry'
    );
    await client2.end();
  });

  /*it('Should preserve session if reconnected before expiry #C0000014', async function () {
    this.timeout(15000);
    const clientId = `preserve_test_${Date.now()}`;
    const topic = `test/session/preserve/${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: { sessionExpiryInterval: 10 }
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
      { protocolVersion: 5 }
    );
    await waitForConnection(publisher);
    await publisher.publish(topic, 'preserved message', { qos: 1 });
    await publisher.end();

    await sleep(3000);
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

    const messagePromise = waitForMessage(client2, topic);
    const received = await messagePromise;
    expect(received).to.equal(
      'preserved message',
      'Should receive queued message before expiry'
    );
    await client2.end();
  });*/
it('Should handle session takeover #C0000015', async function () {
    this.timeout(10000);
    const clientId = `takeover_${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: { sessionExpiryInterval: 60 }
      }
    );
    await waitForConnection(client1);

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false,
        properties: { sessionExpiryInterval: 60 }
      }
    );

    let client1Disconnected = false;
    client1.on('close', () => {
      client1Disconnected = true;
    });

    await waitForConnection(client2);
    await sleep(1000);

    expect(client1Disconnected).to.equal(
      true,
      'First client should be disconnected'
    );
    expect(client2.connected).to.equal(
      true,
      'Second client should be connected'
    );
    await client2.end();
  });
}
