import _ from 'underscore';
import { halt } from '../../../common/helper.js';
import { runQuery } from '../runQuery.js';
import { Component, Method } from '../Support.js';

export class Broker {
  constructor(url, token) {
    this.url = url;
    this.token = token;
    this.wait = halt;
  }

  getClient(response, username) {
    let _client = undefined;
    const foundClient = _.where(response.data.data.clients, { id: username });
    if (foundClient) {
      _client = foundClient[0];
    }

    return _client;
  }

  //#region query
  async getClients() {
    return runQuery(
      this.url,
      this.token,
      Component.BROKER,
      Method.QUERY,
      'Clients'
    );
  }

  async getClientsDetails(username) {
    return runQuery(
      this.url,
      this.token,
      Component.BROKER,
      Method.QUERY,
      'ClientsDetails',
      { input: username }
    );
  }

  async getServerInfo() {
    return runQuery(
      this.url,
      this.token,
      Component.BROKER,
      Method.QUERY,
      'ServerInfo'
    );
  }

  async getServerConfig() {
    return runQuery(
      this.url,
      this.token,
      Component.BROKER,
      Method.QUERY,
      'ServerConfig'
    );
  }
  //#endregion
}

export class ToolsMQTTClient extends Broker {
  //#region query
  async getMqttServerConfig() {
    return runQuery(
      this.url,
      this.token,
      Component.TOOLS,
      Method.QUERY,
      'MqttServerConfig'
    );
  }
  //#endregion
}
