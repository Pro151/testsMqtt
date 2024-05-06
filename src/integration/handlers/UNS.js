// import _ from 'underscore';
import { halt } from '../../pages/construct/helper.js';
import { runQuery } from '../common.js';
import { Component, Method } from '../Support.js';

export class UNS {
  constructor(url, token) {
    this.url = url;
    this.token = token;
    this.wait = halt;
  }

  //#region query
  async getNamespace() {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.QUERY,
      'Namespace'
    );
  }

  // not implemented
  async getNamespaceClasses() {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.QUERY,
      'NamespaceClasses'
    );
  }

  async getKafkaPubFilters() {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.QUERY,
      'KafkaPubFilters'
    );
  }
  //#endregion
}
