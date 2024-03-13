/* eslint-disable no-console */

import * as chai from 'chai';
import dotenv from 'dotenv';
import * as MQTT from 'async-mqtt';
import { unwrap } from '../../../src/pages/construct/helper.js';
import {
  keycloakGetAdminToken,
  keycloakGetIDEUserID,
  keycloakUserResetPassword,
  authenticate
} from '../../../src/integration/handlers/keycloak.js';
import { Broker } from '../../../src/integration/handlers/Broker.js';
import { Account } from '../../../src/integration/handlers/Account.js';

const expect = chai.expect;

dotenv.config({});

describe('@local - Run specific tests locally', async function () {
  let url;
  const host =
    process.env.CI_PIPELINE_SOURCE === 'merge_request_event'
      ? 'docker'
      : 'localhost';

  before(async () => {
    url = `https://localhost`;

    const adminToken = await keycloakGetAdminToken(url);
    const userId = await keycloakGetIDEUserID(url, adminToken);
    return keycloakUserResetPassword(url, adminToken, userId);
  });

  it('Should get all clients', async () => {
    const token = await authenticate(url);
    const handler = new Broker(url, token);
    const res = await handler.getClients();
    expect(res.status).to.equal(200);
  });

  it('Should get client details', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Broker(url, token);
    const accHandler = new Account(url, token);
    const acc = await accHandler.createAccount(username);
    const pw = acc.data.data.accountCreate.password;
    const options = {
      clientId: username,
      username: username,
      password: pw
    };

    const mqttClient = MQTT.connect(`wss://${host}:8882`, options);
    await handler.wait(5);

    const res = await handler.getClients();
    expect(res.status).to.equal(200);
    const client = handler.getClient(res, username);
    expect(client).to.have.property('id');
    expect(client.id).to.equal(username);
    expect(client).to.have.property('connected');
    expect(client).to.have.property('lastSeen');
    expect(client).to.have.property('account');

    return mqttClient.end();
  });

  it('Should get server info', async () => {
    const token = await authenticate(url);
    const handler = new Broker(url, token);
    const res = await handler.getServerInfo();
    expect(res.status).to.equal(200);
    expect(res.data.data.server.info).to.have.property('version');
    expect(res.data.data.server.info).to.have.property('uptime');
    expect(res.data.data.server.info).to.have.property('clientsConnected');
    expect(res.data.data.server.info).to.have.property('clientsConnected');
  });

  it('Should get server config', async () => {
    const token = await authenticate(url);
    const handler = new Broker(url, token);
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
});
