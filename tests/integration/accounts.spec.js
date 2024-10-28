import * as chai from 'chai';
const expect = chai.expect;

import log from '../../lib/log.js';

import { unwrap } from '../../common/helper.js';
import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Account } from '../../src/integration/handlers/Account.js';

export default function () {
  it('Should create an account #C3584049', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    const res = await handler.createAccount(username);
    expect(res.status).to.equal(200);
  });

  it('Should get all accounts #C3584050', async function () {
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    const res = await handler.getAllAccounts();
    expect(res.status).to.equal(200);
  });

  it('Should get account details #C3584051', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    await handler.createAccount(username);

    const accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);
    const details = await handler.getAccountDetailsByID(id);
    expect(details.status).to.equal(200);
    expect(details.data.data.account[0].username).to.equal(username);
  });

  it('Should change account password #C3584052', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    let account = await handler.createAccount(username);
    expect(account.status).to.equal(200);
    const pw = account.data.data.accountCreate.password;
    log.debug('Old password: ', pw);
    expect(pw).to.not.equal(undefined);

    const accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);

    account = await handler.updateAccountByID(id);
    const pw2 = account.data.data.accountUpdate.password;
    log.debug('New password: ', pw2);
    expect(pw2).to.not.equal(undefined);
    expect(pw).to.not.equal(pw2);
  });

  it('Should delete an account #C3584054', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    await handler.createAccount(username);

    let accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);
    const res = await handler.deleteAccount(id);
    expect(res.status).to.equal(200);

    accounts = await handler.getAllAccounts();
    expect(handler.getAccountNames(accounts)).not.to.contain(username);
  });

  it('Should disable an account #C3584053', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    await handler.createAccount(username);

    let accounts = await handler.getAllAccounts();
    const id = handler.getAccountID(accounts, username);
    const res = await handler.disableAccount(id);
    expect(res.status).to.equal(200);

    const details = await handler.getAccountDetailsByID(id);
    expect(details.data.data.account[0].enabled).to.equal(false);
  });

  it('Should enable an account #C3584055', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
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

  it('Should create a LE token #C3584056', async function () {
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    let res = await handler.createToken(this.url);
    expect(res.status).to.equal(200);
    expect(res.data.data.createToken).to.have.property('token');
  });

  it('Should not create a duplicate account #C3997980', async function () {
    const username = unwrap('user{create_randint}');
    const token = await authenticate(this.url);
    const handler = new Account(this.url, token);
    const res1 = await handler.createAccount(username);
    expect(res1.status).to.equal(200);
    const res2 = await handler.createAccount(username);
    expect(res2.status).to.equal(200);
    expect(res2.data).to.deep.include({
      errors: [
        {
          message: 'masked error',
          path: ['accountCreate']
        }
      ],
      data: {
        accountCreate: null
      }
    });
  });
}
