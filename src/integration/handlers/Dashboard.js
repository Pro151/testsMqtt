import _ from 'underscore';
import { halt } from '../../pages/construct/helper.js';
import { runQuery } from '../common.js';
import { Component, Method } from '../Support.js';

export class Dashboard {
  constructor(url, token) {
    this.url = url;
    this.token = token;
    this.wait = halt;
  }

  filterTopics(topics) {
    return _.map(topics, (t) => {
      return {
        topic: t.path,
        msgCount: t.msgCount
      };
    });
  }

  //#region query
  async getVersion() {
    return runQuery(
      this.url,
      this.token,
      Component.DASHBOARD,
      Method.QUERY,
      'Version'
    );
  }

  async getDashboardData() {
    return runQuery(
      this.url,
      this.token,
      Component.DASHBOARD,
      Method.QUERY,
      'DashboardData'
    );
  }

  async getTopics() {
    return runQuery(
      this.url,
      this.token,
      Component.DASHBOARD,
      Method.QUERY,
      'Topics'
    );
  }
  //#endregion
}
