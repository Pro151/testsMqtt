import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Broker } from '../../src/integration/handlers/Broker.js';

export default function () {
  it('Should get all clients #C3744645', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getClients();
    expect(res.status).to.equal(200);
  });
  it('Check for the client details and status (Connected/Disconnected) #C3744646', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getClients();
    expect(res.status).to.equal(200);
    let client = handler.getClient(res, this.clientUsername);
    expect(client).to.have.property('id');
    expect(client.id).to.equal(this.clientUsername);
    expect(client).to.have.property('connected');
    expect(client).to.have.property('connected').that.is.a('boolean');
    expect(client.connected).to.equal(true);
    expect(client).to.have.property('lastSeen');
    expect(client).to.have.property('account');
    expect(client.account).to.have.property('id');
    expect(client.account).to.have.property('username');
    expect(client.account).to.have.property('acType');
    expect(client.account).to.have.property('enabled');
    expect(client.account).to.have.property('__typename');

    await this.mqttClient.end();
    await handler.wait(5);

    const res2 = await handler.getClients();
    expect(res2.status).to.equal(200);
    client = handler.getClient(res2, this.clientUsername);

  if (client !== undefined) {
    // Case: Client is still available in Redis (disconnected)
    expect(client.id).to.equal(this.clientUsername);
    expect(client).to.have.property('connected');
    expect(client.connected).to.equal(false);
  } else {
    // Case: Client is no longer in Redis (expired)
    expect(client).to.equal(undefined);;
  }
  });

  it('Should get server info #C3744647', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getServerInfo();
    expect(res.status).to.equal(200);
    expect(res.data.data.server).to.have.property('sumInfo');
    expect(res.data.data.server.sumInfo).to.have.property('bytesSent');
    expect(res.data.data.server.sumInfo).to.have.property('bytesRcvd');
    expect(res.data.data.server.sumInfo).to.have.property('msgSent');
    expect(res.data.data.server.sumInfo).to.have.property('msgRcvd');
    expect(res.data.data.server.sumInfo).to.have.property('msgDropped');
    expect(res.data.data.server.sumInfo).to.have.property('packetsSent');
    expect(res.data.data.server.sumInfo).to.have.property('packetsRcvd');
    expect(res.data.data.server.sumInfo).to.have.property('clientsConnected');
    expect(res.data.data.server.sumInfo).to.have.property(
      'clientsDisconnected'
    );
    expect(res.data.data.server.sumInfo).to.have.property('clientsMax');
    expect(res.data.data.server.sumInfo).to.have.property('clientsTotal');
    expect(res.data.data.server.sumInfo).to.have.property('subscriptions');
  });

  it('Should get server config #C3744648', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getServerConfig();
    expect(res.status).to.equal(200);
    expect(res.data.data.server).to.have.property('config');
    expect(res.data.data.server.config).to.have.property('ssl');
    expect(res.data.data.server.config).to.have.property('socketTCP');
    expect(res.data.data.server.config).to.have.property('socketWS');
    expect(res.data.data.server.config).to.have.property('socketHealthCheck');
    expect(res.data.data.server.config).to.have.property('sslEnabled');
    expect(res.data.data.server.config.sslEnabled).to.equal(true);
    expect(res.data.data.server.config).to.have.property('updateEnabled');
  });
}
