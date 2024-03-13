/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

import path from 'path';
import * as fs from 'fs';
import * as chai from 'chai';
import tc, { Wait } from 'testcontainers';
import dotenv from 'dotenv';
import { halt, unwrap } from '../../../src/pages/construct/helper.js';
import {
  keycloakGetAdminToken,
  keycloakGetIDEUserID,
  keycloakUserResetPassword,
  authenticate
} from '../../../src/integration/handlers/keycloak.js';
import { Account } from '../../../src/integration/handlers/Account.js';

const { DockerComposeEnvironment } = tc;
const expect = chai.expect;

dotenv.config({});

describe('@compose - Integration tests suite with compose', async function () {
  let url;
  let server;
  let writer;
  let mqtt;
  let detected;
  let environment;
  const errors = ['WARNING: DATA RACE', 'panic', 'runtime error'];
  let summary = {
    times: 0,
    tests: []
  };

  before(async () => {
    writer = fs.createWriteStream('./mocha/mocha-dr.log');
    environment = await new DockerComposeEnvironment(
      path.join(process.cwd(), 'docker'),
      'docker-compose.yml'
    )
      .withEnvironmentFile(path.join(process.cwd(), 'docker', '.env'))
      .withWaitStrategy('tahoe_mqtt', Wait.forLogMessage('gql started'))
      .withWaitStrategy(
        'tahoe_webui',
        Wait.forLogMessage('start worker process')
      )
      .withWaitStrategy(
        'tahoe_webui',
        Wait.forSuccessfulCommand(
          'wget https://localhost/auth --no-check-certificate --server-response -O/dev/null'
        )
      )
      .withStartupTimeout(60000)
      .up();

    server = environment.getContainer('tahoe_webui');

    url = `https://${server.getHost()}`;
    mqtt = environment.getContainer('tahoe_mqtt');
    (await mqtt.logs())
      .on('data', (line) => {
        writer.write(line);
        if (errors.some((err) => line.includes(err)) === true) {
          detected++;
          summary.times++;
        }
      })
      .on('err', (line) => console.error(line))
      .on('end', () => console.log('Stream closed'));

    await halt(5);

    const adminToken = await keycloakGetAdminToken(url);
    const userId = await keycloakGetIDEUserID(url, adminToken);
    return keycloakUserResetPassword(url, adminToken, userId);
  });

  after(async () => {
    await writer.close();
    await environment.down();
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

  describe('Rules and permissions', function () {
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
});
