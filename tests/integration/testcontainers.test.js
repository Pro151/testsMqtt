import * as chai from 'chai';
import * as MQTT from 'async-mqtt';
import { unwrap } from '../../common/helper.js';
import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { TestrailUNS } from '../../lib/testrail.js';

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
import testSpecificCases from './specific.spec.js';
import testInflightMqtt from './inflightMqtt.spec.js';
import testMqttInterop from './mqtt-interop.spec.js';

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

  describe('MQTT Interoperability Test', function () {
    before(async function () {
      this.clientUsername = unwrap('mqtt_test_{create_randint}');
      const token = await authenticate(env.url);
      const accHandler = new Account(env.url, token);
      const acc = await accHandler.createAccount(this.clientUsername);
      this.clientPassword = acc.data.data.accountCreate.password;

      const accounts = await accHandler.getAllAccounts();
      const accid = accHandler.getAccountID(accounts, this.clientUsername);
      await accHandler.accountAddRules(accid, '#', 'publishSubscribe');
      await accHandler.wait(3);

      this.mqttUrl = env.getMqttUrl();
      this.url = env.url;
    });

    afterEach(async function () {
      return testrail.saveResult(this.currentTest);
    });

    testMqttInterop();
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

  const repeat = Array.from({ length: 10 }, (_, index) => index + 1);
  for (const rep of repeat) {
    if (envType.toLowerCase() !== 'static' && rep > 1) {
      break;
    }
    describe(`Specific case - attempt ${rep}`, function () {
      before(async function () {
        const mqttUrl = env.getMqttUrl();
        this.url = env.url;

        const token = await authenticate(env.url);
        const accHandler = new Account(env.url, token);

        const acc1 = await accHandler.createAccount(
          unwrap('client{create_randint}')
        );
        const acc2 = await accHandler.createAccount(
          unwrap('client{create_randint}')
        );
        const acc3 = await accHandler.createAccount(
          unwrap('client{create_randint}')
        );
        const acc4 = await accHandler.createAccount(
          unwrap('client{create_randint}')
        );
        const acc5 = await accHandler.createAccount(
          unwrap('publisher{create_randint}')
        );

        await accHandler.wait(3);

        const accData = [
          {
            clientId: acc1.data.data.accountCreate.account.username,
            username: acc1.data.data.accountCreate.account.username,
            password: acc1.data.data.accountCreate.password
          },
          {
            clientId: acc2.data.data.accountCreate.account.username,
            username: acc2.data.data.accountCreate.account.username,
            password: acc2.data.data.accountCreate.password
          },
          {
            clientId: acc3.data.data.accountCreate.account.username,
            username: acc3.data.data.accountCreate.account.username,
            password: acc3.data.data.accountCreate.password
          },
          {
            clientId: acc4.data.data.accountCreate.account.username,
            username: acc4.data.data.accountCreate.account.username,
            password: acc4.data.data.accountCreate.password
          },
          {
            clientId: acc5.data.data.accountCreate.account.username,
            username: acc5.data.data.accountCreate.account.username,
            password: acc5.data.data.accountCreate.password
          }
        ];

        const accounts = await accHandler.getAllAccounts();
        await accHandler.accountAddRules(
          accHandler.getAccountID(accounts, accData[0].username),
          '#',
          'Subscribe'
        );
        await accHandler.accountAddRules(
          accHandler.getAccountID(accounts, accData[1].username),
          '#',
          'Subscribe'
        );
        await accHandler.accountAddRules(
          accHandler.getAccountID(accounts, accData[2].username),
          '#',
          'Subscribe'
        );
        await accHandler.accountAddRules(
          accHandler.getAccountID(accounts, accData[3].username),
          '#',
          'Subscribe'
        );
        await accHandler.accountAddRules(
          accHandler.getAccountID(accounts, accData[4].username),
          '#',
          'publishSubscribe'
        );

        this.client1 = MQTT.connect(mqttUrl, accData[0]);
        this.client2 = MQTT.connect(mqttUrl, accData[1]);
        this.client3 = MQTT.connect(mqttUrl, accData[2]);
        this.client4 = MQTT.connect(mqttUrl, accData[3]);
        this.publisher = MQTT.connect(mqttUrl, accData[4]);

        await accHandler.wait(5);
      });

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
      });

      after(async function () {
        await this.client1.end();
        await this.client2.end();
        await this.client3.end();
        await this.client4.end();
        await this.publisher.end();
      });

      testSpecificCases();
    });
  }

  describe('MQTT Inflight Message Delivery', function () {
    this.timeout(1500000);

    before(function () {
      this.url = env.url;
      this.mqttUrl = env.getMqttUrl();
    });

    afterEach(async function () {
      return testrail.saveResult(this.currentTest);
    });

    testInflightMqtt();
  });
});
