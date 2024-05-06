import * as chai from 'chai';
import * as MQTT from 'async-mqtt';
import { unwrap } from '../../src/pages/construct/helper.js';
import { authenticate } from '../../src/integration/handlers/keycloak.js';

import { Account } from '../../src/integration/handlers/Account.js';
import { Environment } from '../../src/integration/containers/Environment.js';

import testAccounts from './accounts.spec.js';
import testAccountsPermissions from './accountsPermissions.spec.js';
import testBroker from './broker.spec.js';
import testDashboard from './dashboard.spec.js';
import testUNS from './uns.spec.js';

const expect = chai.expect;

describe('@testcontainers - Litmus UNS', function () {
  const env = new Environment();

  //#region configuration
  before(async function () {
    return env.init();
  });

  after(async function () {
    await env.tearDown();
  });

  beforeEach(function () {
    if (env.environment.toLowerCase() !== 'static') {
      env.detected = 0;
    }
  });

  afterEach(function () {
    if (env.environment.toLowerCase() !== 'static') {
      env.updateSummary(this.currentTest.title);
    }
  });
  //#endregion

  describe('Security', function () {
    context('Accounts', function () {
      before(function () {
        this.url = env.url;
      });

      testAccounts();
    });

    context('Rules and permissions', function () {
      before(async function () {
        const username = unwrap('user{create_randint}');
        const token = await authenticate(env.url);
        this.handler = new Account(env.url, token);
        const res = await this.handler.createAccount(username);
        expect(res.status).to.equal(200);
        const accounts = await this.handler.getAllAccounts();
        this.id = this.handler.getAccountID(accounts, username);
        this.url = env.url;
      });

      testAccountsPermissions();
    });
  });

  describe('Broker', function () {
    before(async function () {
      let mqttUrl;
      this.clientUsername = unwrap('user{create_randint}');
      const token = await authenticate(env.url);
      const accHandler = new Account(env.url, token);
      const acc = await accHandler.createAccount(this.clientUsername);
      const pw = acc.data.data.accountCreate.password;
      const options = {
        clientId: this.clientUsername,
        username: this.clientUsername,
        password: pw
      };

      mqttUrl = env.getMqttUrl();
      this.mqttClient = MQTT.connect(mqttUrl, options);
      this.url = env.url;
      await accHandler.wait(5);
    });

    after(async function () {
      await this.mqttClient.end();
    });

    testBroker();
  });

  describe('Dashboard', function () {
    before(function () {
      this.mqttUrl = env.getMqttUrl();
      this.url = env.url;
    });

    testDashboard();
  });

  describe('UNS', function () {
    before(function () {
      this.url = env.url;
    });

    testUNS();
  });
});
