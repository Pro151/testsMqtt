import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should disconnect first client when second connects with same client ID #C0000055', async function () {
    this.timeout(10000);
    const clientId = `duplicate_${Date.now()}`;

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
    expect(client1.connected).to.equal(true, 'First client should be connected');

    let client1Disconnected = false;
    client1.on('close', () => {
      client1Disconnected = true;
    });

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
    await sleep(1000);

    expect(client1Disconnected).to.equal(
      true,
      'First client should be disconnected when second client connects'
    );
    expect(client2.connected).to.equal(
      true,
      'Second client should be connected'
    );

    await client2.end();
  });

  it('Should handle session takeover with duplicate client ID in MQTT v3.1.1 #C0000056', async function () {
    this.timeout(10000);
    const clientId = `duplicate_v311_${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: clientId,
        clean: false
      }
    );

    await waitForConnection(client1);
    expect(client1.connected).to.equal(true, 'First client should be connected');

    let client1Disconnected = false;
    client1.on('close', () => {
      client1Disconnected = true;
    });

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: clientId,
        clean: false
      }
    );

    await waitForConnection(client2);
    await sleep(1000);

    expect(client1Disconnected).to.equal(
      true,
      'First client should be disconnected (v3.1.1 session takeover)'
    );
    expect(client2.connected).to.equal(
      true,
      'Second client should be connected'
    );

    await client2.end();
  });
}
