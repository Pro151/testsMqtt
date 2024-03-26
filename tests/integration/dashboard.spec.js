import * as chai from 'chai';
import * as MQTT from 'async-mqtt';
import { unwrap } from '../../src/pages/construct/helper.js';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Dashboard } from '../../src/integration/handlers/Dashboard.js';
import { Account } from '../../src/integration/handlers/Account.js';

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

  it('Should get topic info', async function () {
    //#region prepare the test
    const username = unwrap('user{create_randint}');
    const topic = unwrap('topic{topic_randint}');
    const token = await authenticate(this.url);
    const handler = new Dashboard(this.url, token);
    const accHandler = new Account(this.url, token);
    let res = await accHandler.createAccount(username);
    expect(res.status).to.equal(200);
    const pw = res.data.data.accountCreate.password;
    const options = {
      clientId: username,
      username: username,
      password: pw
    };
    const mqttClient = MQTT.connect(this.mqttUrl, options);
    const accounts = await accHandler.getAllAccounts();
    const accid = accHandler.getAccountID(accounts, username);
    res = await accHandler.accountAddRules(accid, topic, 'publishSubscribe');
    expect(res.status).to.equal(200);
    await accHandler.wait(5);
    const push = await mqttClient
      .publish(topic, 'hello from the testcontainers client')
      .catch(async function (err) {
        /* eslint-disable no-console */
        console.error(err);
        await mqttClient.end();
        return new Error(err);
      });
    expect(push instanceof Error).to.equal(false);
    await mqttClient.end();
    //#endregion

    res = await handler.getTopics();
    expect(handler.filterTopics(res.data.data.topics)).to.deep.include({
      topic: topic,
      msgCount: 1
    });
  });
}
