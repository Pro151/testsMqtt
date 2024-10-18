import * as chai from 'chai';
const expect = chai.expect;

// import log from '../../lib/log.js';
import { unwrap } from '../../common/helper.js';

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Account } from '../../src/integration/handlers/Account.js';

import { login, LE } from '../../src/integration/handlers/le.js';

const unsURL = process.env.TEST_URL;
const leURL = process.env.LE_TEST_URL;

export default function () {
  it('Should create UNS connector on LE and enable integration', async function () {
    const connectorName = unwrap('connector{name_randint}');
    const tokenUNS = await authenticate(unsURL);
    const tokenLE = await login();

    const accountUNS = new Account(unsURL, tokenUNS);
    const le = new LE(leURL, tokenLE);
    let res = await accountUNS.createToken(unsURL);
    expect(res.status).to.equal(200);
    const unsAccountToken = res.data.data.createToken.token;

    res = await le.createConnector(connectorName, unsAccountToken, true, true);
    expect(res.status).to.equal(200);
    const connectorID = res.data.data.CreateInstance.InstanceID;
    await le.wait(3); // wait for the connection to be established

    res = await le.listConnectors();
    expect(res.status).to.equal(200);
    const connector = le.filterConnector(res, connectorID);

    const config = JSON.parse(connector.Config);
    expect(connector.ProviderID).to.equal('litmus-uns');
    expect(connector.Enabled).to.equal(true);
    expect(connector.Online).to.equal(true);
    expect(connector.Status).to.equal('ONLINE');
    expect(config.name).to.equal(connectorName);
  });

  it('Should check if the UNS connector will update the status when connection with UNS is broken', async function () {
    const connectorName = unwrap('connector{name_randint}');
    const tokenUNS = await authenticate(unsURL);
    const tokenLE = await login();

    const accountUNS = new Account(unsURL, tokenUNS);
    const le = new LE(leURL, tokenLE);
    let res = await accountUNS.createToken(unsURL);
    expect(res.status).to.equal(200);
    const unsAccountToken = res.data.data.createToken.token;
    const unsAccountWrongToken =
      'eyJvbmVUaW1lVG9rZW4iOiI4NDc4OTNmNS11bnMtNDk3OC1iODRkLTg1MWQ0YzYzN2M0OCIsInB1YmxpY1VSTCI6Imh0dHBzOi8vMzUuMTkyLjExMS4xMDMvYXBpL3YxL2pvaW4ifQ==';

    res = await le.createConnector(connectorName, unsAccountToken, true, true);
    expect(res.status).to.equal(200);
    const connectorID = res.data.data.CreateInstance.InstanceID;
    await le.wait(3); // wait for the connection to be established

    res = await le.listConnectors();
    expect(res.status).to.equal(200);
    let connector = le.filterConnector(res, connectorID);
    expect(connector.Enabled).to.equal(true);
    expect(connector.Online).to.equal(true);
    expect(connector.Status).to.equal('ONLINE');

    res = await le.updateConnector(
      connectorID,
      connectorName,
      unsAccountWrongToken,
      true,
      true
    );
    expect(res.status).to.equal(200);
    await le.wait(3); // wait for the connection to be established if possible
    res = await le.listConnectors();
    expect(res.status).to.equal(200);
    connector = le.filterConnector(res, connectorID);

    expect(connector.Enabled).to.equal(true);
    expect(connector.Online).to.equal(false);
    expect(connector.Status).to.equal('FAILED');
  });
}
