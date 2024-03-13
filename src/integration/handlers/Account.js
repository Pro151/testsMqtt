import _ from 'underscore';
import { halt } from '../../../src/pages/construct/helper.js';
import { runQuery } from '../common.js';
import { Component, Method, TopicPermisions } from '../Support.js';

export class Account {
  constructor(url, token) {
    this.url = url;
    this.token = token;
    this.wait = halt;
  }

  getAccountID(response, username) {
    let accountId;
    const foundAccount = _.find(response.data.data.account, { username });
    if (foundAccount) {
      accountId = foundAccount.id;
    }

    return accountId;
  }

  getAccountNames(response) {
    let names = [];
    names = _.map(response.data.data.account, (acc) => {
      return acc.username;
    });

    return names;
  }

  filterRules(rules) {
    return _.map(rules, (r) => {
      return {
        topic: r.path,
        permission: r.perm
      };
    });
  }

  getRuleID(rules, topic) {
    let ruleId;
    const foundRule = _.find(rules, (r) => {
      return r.path === topic;
    });
    if (foundRule) {
      ruleId = foundRule.id;
    }

    return ruleId;
  }

  //#region mutation
  async createAccount(username) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountCreate',
      { input: { username: username } }
    );
  }

  async updateAccountByID(id) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountUpdate',
      { input: { acctId: id } }
    );
  }

  async deleteAccount(id) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountDelete',
      { input: { acctId: id } }
    );
  }

  async disableAccount(id) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountDisable',
      { input: { acctId: id } }
    );
  }

  async enableAccount(id) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountEnable',
      { input: { acctId: id } }
    );
  }

  async accountAddRules(id, topic, rule) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountAddRules',
      {
        input: {
          acctId: id,
          rules: [{ path: topic, perm: TopicPermisions[rule.toUpperCase()] }]
        }
      }
    );
  }

  async accountRemoveRules(accId, rules) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountRemoveRules',
      {
        input: {
          acctId: accId,
          ruleIds: rules
        }
      }
    );
  }

  async accountUpdateRules(accId, updates) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'accountUpdateRules',
      {
        input: {
          acctId: accId,
          rules: updates
        }
      }
    );
  }

  async createToken(url) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.MUTATION,
      'CreateToken',
      { input: { accountId: null, publicURL: url } }
    );
  }
  //#endregion

  //#region query
  async getAllAccounts() {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.QUERY,
      'Account'
    );
  }

  async getAccountDetailsByID(id) {
    return runQuery(
      this.url,
      this.token,
      Component.ACCOUNTS,
      Method.QUERY,
      'AccountDetails',
      { input: id }
    );
  }
  //#endregion
}
