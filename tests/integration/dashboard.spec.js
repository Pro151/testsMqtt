import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Dashboard } from '../../src/integration/handlers/Dashboard.js';

export default function () {
  it('Should get version info', async function () {
    const token = await authenticate(this.url);
    const handler = new Dashboard(this.url, token);
    const res = await handler.getVersion();
    expect(res.status).to.equal(200);
    expect(res.data.data.version).to.have.property('version');
  });

  it('Should get dashboard data', async function () {
    const token = await authenticate(this.url);
    const handler = new Dashboard(this.url, token);
    const res = await handler.getDashboardData();
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('server');
    expect(res.data.data.server).to.have.property('info');
    expect(res.data.data.server.info).to.have.property('version');
    expect(res.data.data.server.info).to.have.property('uptime');
    expect(res.data.data.server.info).to.have.property('bytesSent');
    expect(res.data.data.server.info).to.have.property('bytesRcvd');
    expect(res.data.data.server.info).to.have.property('msgSent');
    expect(res.data.data.server.info).to.have.property('msgRcvd');
    expect(res.data.data.server.info).to.have.property('msgDropped');
    expect(res.data.data.server.info).to.have.property('packetsSent');
    expect(res.data.data.server.info).to.have.property('packetsRcvd');
    expect(res.data.data.server.info).to.have.property('clientsConnected');
    expect(res.data.data.server.info).to.have.property('clientsDisconnected');
    expect(res.data.data.server.info).to.have.property('clientsMax');
    expect(res.data.data.server.info).to.have.property('clientsTotal');
    expect(res.data.data.server.info).to.have.property('subscriptions');
    expect(res.data.data).to.have.property('kafka');
    expect(res.data.data.kafka).to.have.property('status');
    expect(res.data.data.kafka.status).to.have.property('active');
  });
}
