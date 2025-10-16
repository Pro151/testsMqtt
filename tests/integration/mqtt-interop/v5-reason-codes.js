import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should provide reason codes on subscription failure #C0000054', async function () {
    this.timeout(10000);

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(client);

    const invalidTopic = 'test/+invalid/#/more';

    let subscriptionError = null;
    try {
      const result = await client.subscribe(invalidTopic, { qos: 1 });
      if (result && result[0] && result[0].qos === 128) {
        subscriptionError = 'Subscription failed with error code';
      }
    } catch (err) {
      subscriptionError = err;
    }

    expect(subscriptionError).to.not.be.null;

    await client.end();
  });

  it.skip('Should handle DISCONNECT with reason code #C0000055', async function () {
    this.timeout(10000);

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(client);

    let disconnectReceived = false;
    let disconnectReasonCode = null;
    let closeReceived = false;

    client.on('disconnect', (packet) => {
      disconnectReceived = true;
      disconnectReasonCode = packet?.reasonCode;
    });

    client.on('close', () => {
      closeReceived = true;
    });

    await client.end(false, {
      reasonCode: 0,
      properties: {
        reasonString: 'Test disconnection'
      }
    });

    await sleep(500);

    expect(client.connected).to.equal(false, 'Client should be disconnected');
    expect(
      disconnectReceived || closeReceived
    ).to.equal(
      true,
      'Disconnect or close event should be received'
    );
    if (disconnectReceived) {
      expect(disconnectReasonCode).to.equal(0, 'Reason code should be 0');
    }
  });
}
