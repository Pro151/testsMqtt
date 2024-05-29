import _ from 'underscore';
import { halt } from '../../pages/construct/helper.js';
import { runQuery } from '../common.js';
import { Component, Method } from '../Support.js';

export class UNS {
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

  //#region mutation
  async namespaceUpdateRules(id, enterprise = [], site = [], area = []) {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.MUTATION,
      'NamespaceUpdateRules',
      {
        input: {
          id: id,
          cfg: [
            {
              items: enterprise
            },
            {
              items: site
            },
            {
              items: area
            }
          ]
        }
      }
    );
  }

  async namespaceRename(id, structure) {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.MUTATION,
      'NamespaceRename',
      {
        deleteInput: {
          id: id
        },
        createInput: {
          uns: structure
        }
      }
    );
  }

  async removeTopic(name) {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.MUTATION,
      'TopicRemove',
      {
        input: {
          filter: name
        }
      }
    );
  }

  // Deprecated - remove in the future
  async kafkaUpdatePubFilters(filter) {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.MUTATION,
      'KafkaUpdatePubFilters',
      {
        input: {
          filters: filter
        }
      }
    );
  }
  //#endregion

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

  async getNamespaceClasses() {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.QUERY,
      'NamespaceClasses'
    );
  }

  // Deprecated - remove in the future
  async getKafkaPubFilters() {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.QUERY,
      'KafkaPubFilters'
    );
  }

  async getTopics() {
    return runQuery(
      this.url,
      this.token,
      Component.UNS,
      Method.QUERY,
      'Topics'
    );
  }
  //#endregion
}
