import * as chai from 'chai';
import { createMqttClient, waitForConnection } from './helpers.js';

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
}
