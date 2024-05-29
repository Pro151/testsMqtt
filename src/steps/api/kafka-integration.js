/* eslint-disable no-unused-vars */
import { Given, Then } from '@badeball/cypress-cucumber-preprocessor';
import { authenticate } from './handlers/keycloakHandler';
import { setValue, unwrap } from '../../pages/construct/helper';
import * as APIs from '../../../assets/account-apis.json';

let connectorDetails = {
  Enabled: false,
  Brokers: [],
  Balancer: 'RoundRobin',
  Topic: '',
  Username: '',
  Password: '',
  AuthMethod: 'Plain',
  RequireSsl: false,
  TrustedCaChain: null,
  Compression: 'Zstd',
  RequiredAcks: 'Leader',
  WriteTimeoutSec: 10
};

// Deprecated - remove in the future
Given(
  /^I add 'Kafka' bridge on '(.*)' topic publishing to '(.*)' remote topic$/,
  (localTopic, remoteTopic) => {
    localTopic = unwrap(localTopic);
    remoteTopic = unwrap(remoteTopic);
    cy.wrap(authenticate())
      .then((tkn) => {
        cy.graphQL(tkn, Cypress.env('TEST_URL') + '/mqtt/gql', 'POST', {
          operationName: 'KafkaUpdatePubFilters',
          query: APIs['integrations-kafka'].mutation.KafkaUpdatePubFilters,
          variables: {
            input: {
              filters: [remoteTopic, 'kafka/integration', localTopic]
            }
          }
        });
      })
      .then((response) => {
        setValue('response', response);
        cy.wait(Cypress.env('wait1'));
      });
  }
);

Given(/^I reset 'Kafka' integration connector$/, () => {
  connectorDetails.Brokers = ['localhost:9092'];
  connectorDetails.Topic = 'undefined';
  connectorDetails.Username = 'undefined';
  connectorDetails.Password = 'undefined';

  cy.wrap(authenticate())
    .then((tkn) => {
      cy.graphQL(tkn, Cypress.env('TEST_URL') + '/mqtt/gql', 'POST', {
        operationName: 'KafkaUpdateAndReconnect',
        query: APIs['integrations-kafka'].mutation.KafkaUpdateAndReconnect,
        variables: {
          input: connectorDetails
        }
      });
    })
    .then((response) => {
      setValue('response', response);
      cy.wait(Cypress.env('waitShort'));
    });
});

Given(/^I configure 'Kafka' integration connector using$/, (connector) => {
  cy.wrap(authenticate())
    .then((tkn) => {
      cy.wrap(connector.hashes()).each(($el, index, $list) => {
        if ($el.Key === 'Enabled' || $el.Key === 'RequireSsl') {
          connectorDetails[$el.Key] = JSON.parse(
            $el.Value.trim().toLowerCase()
          );
        } else if ($el.Key === 'Brokers') {
          connectorDetails[$el.Key] = [unwrap($el.Value.trim())];
        } else {
          connectorDetails[$el.Key] = unwrap($el.Value.trim());
        }
      });

      cy.graphQL(tkn, Cypress.env('TEST_URL') + '/mqtt/gql', 'POST', {
        operationName: 'KafkaUpdateAndReconnect',
        query: APIs['integrations-kafka'].mutation.KafkaUpdateAndReconnect,
        variables: {
          input: connectorDetails
        }
      });
    })
    .then((response) => {
      setValue('response', response);
      cy.wait(Cypress.env('waitShort'));
    });
});

Given(/^I subscribe to Kafka with default configuration$/, () => {
  cy.task('kafkaSubscribe').then((res) => {
    expect(res).to.equal('success');
  });
});

Then(/^I expect that Kafka received the following$/, (data) => {
  cy.task('kafkaDisconnect').then(($msgs) => {
    cy.log($msgs);
    cy.wrap(data.hashes()).each(($item) => {
      cy.log($item);
      expect($msgs).to.contain($item.Message);
    });
  });
});
