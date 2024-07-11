import * as chai from 'chai';
import * as MQTT from 'async-mqtt';
import { unwrap } from '../../src/pages/construct/helper.js';
import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { TestrailUNS } from '../../src/lib/testrail.js';

import { UNS } from '../../src/integration/handlers/UNS.js';
import { Account } from '../../src/integration/handlers/Account.js';
import { Integrations } from '../../src/integration/handlers/Integrations.js';
import { Environment } from '../../src/integration/containers/Environment.js';

import testAccounts from './accounts.spec.js';
import testAccountsPermissions from './accountsPermissions.spec.js';
import testBroker from './broker.spec.js';
import testDashboard from './dashboard.spec.js';
import testIntegrationsKafka from './kafka.spec.js';
import testTools from './tools.spec.js';
import testUNS from './uns.spec.js';
import testRulesStructureTopics from './uns.rules.spec.js';

const expect = chai.expect;
const envType = process.env.ENVIRONMENT || 'dynamic';

describe('Litmus UNS', function () {
  const testrail = new TestrailUNS();
  const env = new Environment();

  //#region configuration
  before(async function () {
    await testrail.init();
    return env.init();
  });

  after(async function () {
    await testrail.report(true);
    return env.tearDown();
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

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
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

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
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

    afterEach(async function () {
      return testrail.saveResult(this.currentTest);
    });

    testBroker();
  });

  describe('Dashboard', function () {
    before(function () {
      this.url = env.url;
    });

    afterEach(async function () {
      return testrail.saveResult(this.currentTest);
    });

    testDashboard();
  });

  describe('Integrations - Kafka', function () {
    before(function () {
      this.url = env.url;
    });

    afterEach(async function () {
      testrail.saveResult(this.currentTest);

      const token = await authenticate(this.url);
      const k = new Integrations(this.url, token);
      return k.KafkaUpdateAndReconnect(false, ['localhost:9092'], 'Plain');
    });

    testIntegrationsKafka(envType.toLowerCase());
  });

  describe('Tools - MQTT client', function () {
    before(function () {
      this.url = env.url;
    });

    afterEach(async function () {
      return testrail.saveResult(this.currentTest);
    });

    testTools();
  });

  describe('UNS', function () {
    context('Explore', function () {
      before(async function () {
        const clientUsername = unwrap('user{create_randint}');
        this.topic1 = unwrap('topic{topic1_randint}');
        this.topic2 = unwrap('topic{topic2_randint}');
        const token = await authenticate(env.url);
        const accHandler = new Account(env.url, token);
        const acc = await accHandler.createAccount(clientUsername);
        const pw = acc.data.data.accountCreate.password;
        const options = {
          clientId: clientUsername,
          username: clientUsername,
          password: pw
        };

        const mqttUrl = env.getMqttUrl();
        this.mqttClient = MQTT.connect(mqttUrl, options);
        this.url = env.url;
        await accHandler.wait(3);
        const accounts = await accHandler.getAllAccounts();
        const accid = accHandler.getAccountID(accounts, clientUsername);
        const add1 = await accHandler.accountAddRules(
          accid,
          '#',
          'publishSubscribe'
        );
        expect(add1.status).to.equal(200);

        await accHandler.wait(3);
        await this.mqttClient.publish(this.topic1, 'hello topic1');
        await this.mqttClient.publish(this.topic2, 'hello topic2');
        return accHandler.wait(4);
      });

      after(async function () {
        await this.mqttClient.end();
      });

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
      });

      testUNS();
    });

    context('Configure - Rules, structure and topics', function () {
      const defaultNS = 'enterprise/site/area/productionunit';

      before(async function () {
        const clientUsername = unwrap('user{create_randint}');
        this.topic1 = unwrap('topic{topic1_randint}');
        const token = await authenticate(env.url);
        const accHandler = new Account(env.url, token);
        const acc = await accHandler.createAccount(clientUsername);
        const options = {
          clientId: clientUsername,
          username: clientUsername,
          password: acc.data.data.accountCreate.password
        };

        const mqttUrl = env.getMqttUrl();
        this.mqttClient = MQTT.connect(mqttUrl, options);
        this.url = env.url;

        await accHandler.wait(3);
        const accounts = await accHandler.getAllAccounts();
        const accid = accHandler.getAccountID(accounts, clientUsername);
        const perm1 = await accHandler.accountAddRules(
          accid,
          '#',
          'publishSubscribe'
        );
        expect(perm1.status).to.equal(200);
        return accHandler.wait(3);
      });

      beforeEach(async function () {
        const token = await authenticate(this.url);
        const uns = new UNS(this.url, token);
        const ns = await uns.getNamespace();
        return uns
          .namespaceRename(ns.data.data.namespace.id, defaultNS)
          .then(uns.wait(1));
      });

      after(async function () {
        await this.mqttClient.end();
        const token = await authenticate(this.url);
        const uns = new UNS(this.url, token);
        const ns = await uns.getNamespace();
        return uns
          .namespaceRename(ns.data.data.namespace.id, defaultNS)
          .then(uns.wait(1));
      });

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
      });

      testRulesStructureTopics();
    });
  });
});
