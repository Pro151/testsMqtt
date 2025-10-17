import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should match single-level wildcard (+) #C0000008', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const baseTopic = `test/wildcard/${Date.now()}`;
    await client.subscribe(`${baseTopic}/+/data`, { qos: 0 });

    const messagePromise = waitForMessage(client, `${baseTopic}/sensor1/data`);
    await client.publish(`${baseTopic}/sensor1/data`, 'sensor data', {
      qos: 0
    });

    const received = await messagePromise;
    expect(received).to.equal('sensor data');
    await client.end();
  });

  it('Should match multi-level wildcard (#) #C0000009', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const baseTopic = `test/multilevel/${Date.now()}`;
    await client.subscribe(`${baseTopic}/#`, { qos: 0 });

    const messagePromise = waitForMessage(client, `${baseTopic}/a/b/c`);
    await client.publish(`${baseTopic}/a/b/c`, 'deep topic', { qos: 0 });

    const received = await messagePromise;
    expect(received).to.equal('deep topic');
    await client.end();
  });

  it('Should combine wildcards correctly #C0000010', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const baseTopic = `test/combined/${Date.now()}`;
    await client.subscribe(`${baseTopic}/+/sensor/#`, { qos: 0 });

    const messagePromise = waitForMessage(
      client,
      `${baseTopic}/room1/sensor/temp/data`
    );
    await client.publish(`${baseTopic}/room1/sensor/temp/data`, 'temperature', {
      qos: 0
    });

    const received = await messagePromise;
    expect(received).to.equal('temperature');
    await client.end();
  });
}
