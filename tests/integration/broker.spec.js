import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Broker } from '../../src/integration/handlers/Broker.js';

export default function () {
  it('Should get all clients', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getClients();
    expect(res.status).to.equal(200);
  });

  it('Should get client details', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getClients();
    expect(res.status).to.equal(200);

    const client = handler.getClient(res, this.clientUsername);
    expect(client).to.have.property('id');
    expect(client.id).to.equal(this.clientUsername);
    expect(client).to.have.property('connected');
    expect(client).to.have.property('lastSeen');
    expect(client).to.have.property('account');
  });

  it('Should get server info', async function () {
    const token = await authenticate(this.url);
    const handler = new Broker(this.url, token);
    const res = await handler.getServerInfo();
    expect(res.status).to.equal(200);
    expect(res.data.data.server.info).to.have.property('version');
    expect(res.data.data.server.info).to.have.property('uptime');
    expect(res.data.data.server.info).to.have.property('clientsConnected');
    expect(res.data.data.server.info).to.have.property('clientsConnected');
  });

  it('Should get server config', async function () {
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
