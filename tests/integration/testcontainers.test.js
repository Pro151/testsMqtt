/* eslint-disable no-console */

import * as chai from 'chai';
import * as fs from 'fs';
import * as MQTT from 'async-mqtt';
import { Network } from 'testcontainers';
import {
  redisContainer,
  postgresContainer,
  migrationContainer,
  keycloakContainer,
  mqttContainer,
  uiContainer,
  deContainer
} from '../../src/integration/containers/generic.js';
import dotenv from 'dotenv';
import { unwrap } from '../../src/pages/construct/helper.js';
import {
  keycloakGetAdminToken,
  keycloakGetIDEUserID,
  keycloakUserResetPassword,
  authenticate
} from '../../src/integration/handlers/keycloak.js';
import { Account } from '../../src/integration/handlers/Account.js';
import { Broker } from '../../src/integration/handlers/Broker.js';

const expect = chai.expect;

dotenv.config({});

describe('@testcontainers - IDE Accounts', async function () {
  const errors = ['WARNING: DATA RACE', 'panic', 'runtime error'];
  let url;
  let host;
  let mqttPort;
  let writer;
  let detected;
  let summary = {
    times: 0,
    tests: []
  };

  //#region configuration
  before(async () => {
    const network = await new Network().start();

    await redisContainer(network);
    await postgresContainer(network);
    await migrationContainer(network);
    await keycloakContainer(network);
    await deContainer(network);

    const mqtt = await mqttContainer(network);
    const ui = await uiContainer(network);

    host =
      process.env.CI_PIPELINE_SOURCE
        ? 'docker'
        : 'localhost';
    mqttPort = mqtt.getMappedPort(8882);
    url =
      process.env.ISDOCKER === 'true'
        ? `https://host.docker.internal:${ui.getMappedPort(443)}`
        : `https://${host}:${ui.getMappedPort(443)}`;

    writer = fs.createWriteStream('./mocha/mocha-dr.log');
    (await mqtt.logs())
      .on('data', (line) => {
        writer.write(line);
        if (errors.some((err) => line.includes(err)) === true) {
          detected++;
          summary.times++;
        }
      })
      .on('err', (line) => console.error(line));

    const adminToken = await keycloakGetAdminToken(url);
    const userId = await keycloakGetIDEUserID(url, adminToken);
    return keycloakUserResetPassword(url, adminToken, userId);
  });

  after(async () => {
    writer.close();
    if (summary.times > 0) {
      throw new Error(
        `Critical errors detected '${
          summary.times
        }' time(s) during execution of the following tests:\n
        [${summary.tests.join(', ')}]
        `
      );
    }
  });

  beforeEach(function () {
    detected = 0;
  });

  afterEach(function () {
    if (detected > 0) {
      summary.tests.push(this.currentTest.title);
    }
  });
  //#endregion

  it('Should create an account', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Account(url, token);
    const res = await handler.createAccount(username);
    expect(res.status).to.equal(200);
  });

  it('Should get all accounts', async () => {
    const token = await authenticate(url);
    const handler = new Account(url, token);
    const res = await handler.getAllAccounts();
    expect(res.status).to.equal(200);
  });

  it('Should get account details', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Account(url, token);
    await handler.createAccount(username);

    const accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);
    const details = await handler.getAccountDetailsByID(id);
    expect(details.status).to.equal(200);
    expect(details.data.data.account[0].username).to.equal(username);
  });

  it('Should change account password', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Account(url, token);
    let account = await handler.createAccount(username);
    expect(account.status).to.equal(200);
    const pw = account.data.data.accountCreate.password;
    expect(pw).to.not.equal(undefined);

    const accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);

    account = await handler.updateAccountByID(id);
    const pw2 = account.data.data.accountUpdate.password;
    expect(pw2).to.not.equal(undefined);
    expect(pw).to.not.equal(pw2);
  });

  it('Should delete an account', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Account(url, token);
    await handler.createAccount(username);

    let accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);
    const res = await handler.deleteAccount(id);
    expect(res.status).to.equal(200);

    accounts = await handler.getAllAccounts();
    expect(handler.getAccountNames(accounts)).not.to.contain(username);
  });

  it('Should disable an account', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Account(url, token);
    await handler.createAccount(username);

    let accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);
    const res = await handler.disableAccount(id);
    expect(res.status).to.equal(200);

    const details = await handler.getAccountDetailsByID(id);
    expect(details.data.data.account[0].enabled).to.equal(false);
  });

  it('Should enable an account', async () => {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(url);
    const handler = new Account(url, token);
    await handler.createAccount(username);
    let accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);

    let res = await handler.disableAccount(id);
    expect(res.status).to.equal(200);
    let details = await handler.getAccountDetailsByID(id);
    expect(details.data.data.account[0].enabled).to.equal(false);
    res = await handler.enableAccount(id);
    expect(res.status).to.equal(200);

    details = await handler.getAccountDetailsByID(id);
    expect(details.data.data.account[0].enabled).to.equal(true);
  });

  it('Should create a LE token', async () => {
    const token = await authenticate(url);
    const handler = new Account(url, token);
    let res = await handler.createToken(url);
    expect(res.status).to.equal(200);
    expect(res.data.data.createToken).to.have.property('token');
  });

  describe('Accounts - Rules and permissions', function () {
    const username = unwrap('user{create_randint}');
    let handler;
    let id;
    let res;

    before(async () => {
      const token = await authenticate(url);
      handler = new Account(url, token);
      res = await handler.createAccount(username);
      expect(res.status).to.equal(200);
      const accounts = await handler.getAllAccounts();
      id = handler.getAccountID(accounts, username);
    });

    it('Should add Publish permission', async () => {
      const topic = unwrap('topic{topic_randint}');
      res = await handler.accountAddRules(id, topic, 'publish');
      expect(res.status).to.equal(200);
      expect(res.data.data.accountAddRules.account.rules.length).to.equal(1);

      expect(
        handler.filterRules(res.data.data.accountAddRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'Pub' });
    });

    it('Should add Subscribe permission', async () => {
      const topic = unwrap('topic{topic_randint}');
      res = await handler.accountAddRules(id, topic, 'subscribe');
      expect(res.status).to.equal(200);
      expect(res.data.data.accountAddRules.account.rules.length).to.equal(2);
      expect(
        handler.filterRules(res.data.data.accountAddRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'Sub' });
    });

    it('Should add Publish & Subscribe permission', async () => {
      const topic = unwrap('topic{topic_randint}');
      res = await handler.accountAddRules(id, topic, 'publishSubscribe');
      expect(res.status).to.equal(200);
      expect(res.data.data.accountAddRules.account.rules.length).to.equal(3);
      expect(
        handler.filterRules(res.data.data.accountAddRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'PubSub' });
    });

    it('Should add Deny permission', async () => {
      const topic = unwrap('topic{topic_randint}');
      res = await handler.accountAddRules(id, topic, 'deny');
      expect(res.status).to.equal(200);
      expect(res.data.data.accountAddRules.account.rules.length).to.equal(4);
      expect(
        handler.filterRules(res.data.data.accountAddRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'Deny' });
    });

    it('Should remove account rule', async () => {
      const topic = unwrap('topic{topic_randint}');
      res = await handler.accountAddRules(id, topic, 'publish');
      expect(res.status).to.equal(200);
      const rid = handler.getRuleID(
        res.data.data.accountAddRules.account.rules,
        topic
      );
      expect(
        handler.filterRules(res.data.data.accountAddRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'Pub' });
      res = await handler.accountRemoveRules(id, [rid]);
      expect(
        handler.filterRules(res.data.data.accountRemoveRules.account.rules)
      ).not.to.deep.include({ topic: topic, permission: 'Pub' });
    });

    it('Should update account rule', async () => {
      const topic = unwrap('topic{topic_randint}');
      res = await handler.accountAddRules(id, topic, 'subscribe');
      expect(res.status).to.equal(200);
      const rid = handler.getRuleID(
        res.data.data.accountAddRules.account.rules,
        topic
      );
      expect(
        handler.filterRules(res.data.data.accountAddRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'Sub' });
      res = await handler.accountUpdateRules(id, [
        { id: rid, path: topic, perm: 'Deny' }
      ]);
      expect(
        handler.filterRules(res.data.data.accountUpdateRules.account.rules)
      ).to.deep.include({ topic: topic, permission: 'Deny' });
    });
  });

  describe('Broker - Clients', async function () {
    let mqttClient;
    let mqttUrl;
    const clientUsername = unwrap('user{create_randint}');

    before(async () => {
      const token = await authenticate(url);
      const accHandler = new Account(url, token);
      const acc = await accHandler.createAccount(clientUsername);
      const pw = acc.data.data.accountCreate.password;
      const options = {
        clientId: clientUsername,
        username: clientUsername,
        password: pw
      };

      mqttUrl =
        process.env.ISDOCKER === 'true'
          ? `wss://host.docker.internal:${mqttPort}`
          : `wss://${host}:${mqttPort}`;
      mqttClient = MQTT.connect(mqttUrl, options);
      await accHandler.wait(5);
    });

    after(async () => {
      await mqttClient.end();
    });

    it('Should get all clients', async () => {
      const token = await authenticate(url);
      const handler = new Broker(url, token);
      const res = await handler.getClients();
      expect(res.status).to.equal(200);
    });

    it('Should get client details', async () => {
      const token = await authenticate(url);
      const handler = new Broker(url, token);
      const res = await handler.getClients();
      expect(res.status).to.equal(200);

      const client = handler.getClient(res, clientUsername);
      expect(client).to.have.property('id');
      expect(client.id).to.equal(clientUsername);
      expect(client).to.have.property('connected');
      expect(client).to.have.property('lastSeen');
      expect(client).to.have.property('account');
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
});
