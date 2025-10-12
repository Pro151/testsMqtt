import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should detect connection lost #C0000027', async function () {
    this.timeout(10000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        keepalive: 5
      }
    );

    await waitForConnection(client);

    let connectionLost = false;
    client.on('close', () => {
      connectionLost = true;
    });

    client.stream.destroy();

    await sleep(1000);
    expect(connectionLost).to.equal(true);
  });

  it('Should attempt reconnection after connection lost #C0000028', async function () {
    this.timeout(15000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        keepalive: 5,
        reconnectPeriod: 2000
      }
    );

    await waitForConnection(client);
    expect(client.connected).to.equal(true);

    client.stream.destroy();

    await sleep(1000);
    expect(client.connected).to.equal(false);

    await sleep(3000);
    expect(client.connected).to.equal(true);

    await client.end();
  });
}
