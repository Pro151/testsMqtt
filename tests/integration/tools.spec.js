import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { ToolsMQTTClient } from '../../src/integration/handlers/Broker.js';

export default function () {
  it('Should get MQTT server config #C3744508', async function () {
    const token = await authenticate(this.url);
    const handler = new ToolsMQTTClient(this.url, token);
    const res = await handler.getMqttServerConfig();
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('server');
    expect(res.data.data.server).to.have.property('config');
    expect(res.data.data.server.config).to.have.property('ssl');
    expect(res.data.data.server.config).to.have.property('socketWS');
    expect(res.data.data.server.config).to.have.property('__typename');
    expect(res.data.data.server.config.__typename).to.equal('ServerConfig');
    expect(res.data.data.server.config.ssl).to.have.property('ca');
    expect(res.data.data.server.config.ssl).to.have.property('cert');
    expect(res.data.data.server.config.ssl.socketWSS).to.have.property('port');
    expect(res.data.data.server.config.ssl.socketWSS.port).to.equal(8882);
    expect(res.data.data.server.config.ssl.socketWSS).to.have.property(
      'enabled'
    );
    expect(res.data.data.server.config.socketWS).to.have.property('port');
    expect(res.data.data.server.config.socketWS).to.have.property('enabled');
    expect(res.data.data.server.config.socketWS.port).to.equal(1882);
  });
}
