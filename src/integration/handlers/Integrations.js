import { halt } from '../../pages/construct/helper.js';
import { runQuery } from '../common.js';
import { Component, Method } from '../Support.js';

export class Integrations {
  constructor(url, token) {
    this.url = url;
    this.token = token;
    this.wait = halt;
  }

  //#region mutations
  async kafkaUpdatePubFilters(username) {
    return runQuery(
      this.url,
      this.token,
      Component.INTEGRATIONS,
      Method.MUTATION,
      'KafkaUpdatePubFilters',
      { input: { username: username } }
    );
  }

  async KafkaUpdateAndReconnect(
    enabled,
    brokers,
    authMethod = 'Plain',
    username = '',
    password = '',
    requireSsl = false,
    topicIn = '#',
    topicOut = 'litmus'
  ) {
    return runQuery(
      this.url,
      this.token,
      Component.INTEGRATIONS,
      Method.MUTATION,
      'KafkaUpdateAndReconnect',
      {
        input: {
          Enabled: enabled,
          Brokers: brokers,
          Balancer: 'RoundRobin',
          Topic: '',
          TopicsMapping: [
            {
              __typename: 'KafkaMappingItem',
              InTopic: topicIn,
              OutTopic: topicOut
            }
          ],
          Username: username,
          Password: password,
          AuthMethod: authMethod,
          RequireSsl: requireSsl,
          TrustedCaChain: null,
          Compression: 'Zstd',
          RequiredAcks: 'Leader',
          WriteTimeoutSec: 10
        }
      }
    );
  }
  //#endregion

  //#region query
  async getKafka() {
    return runQuery(
      this.url,
      this.token,
      Component.INTEGRATIONS,
      Method.QUERY,
      'Kafka'
    );
  }
  //#endregion
}
