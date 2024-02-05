/* eslint-disable no-unused-vars */
import { Given, Then } from '@badeball/cypress-cucumber-preprocessor';
import { getValue, unwrap, getStack } from '../../pages/construct/helper';
import {
  publishToMQTT,
  subscribeToMQTT
} from '../../steps/api/handlers/mqHandler';

Given(
  /^I send message '(.*)' to '(.*)' topic using '(.*)' account$/,
  (msg, topic, acc) => {
    const brokerUrl = `wss://${Cypress.env('TEST_URL').replace(
      'https://',
      ''
    )}:8882`;

    topic = unwrap(topic);
    acc = unwrap(acc);
    cy.log('Account: ' + acc);
    cy.log('Topic: ' + topic);

    const options = {
      clientId: acc,
      username: acc,
      password: getValue(acc)
    };

    cy.wrap(publishToMQTT(brokerUrl, options, topic, JSON.parse(msg))).then(
      (publish) => {
        expect(publish).to.equal('success');
      }
    );
    cy.wait(Cypress.env('wait1'));
  }
);

Given(
  /^I receive message '(.*)' in '(.*)' topic using '(.*)' account$/,
  (msg, topic, acc) => {
    const brokerUrl = `wss://${Cypress.env('TEST_URL').replace(
      'https://',
      ''
    )}:8882`;

    topic = unwrap(topic);
    acc = unwrap(acc);
    cy.log('Account: ' + acc);
    cy.log('Topic: ' + topic);

    const options = {
      clientId: acc,
      username: acc,
      password: getValue(acc)
    };

    cy.wrap(subscribeToMQTT(brokerUrl, options, topic, JSON.parse(msg))).then(
      (subscribe) => {
        expect(subscribe).to.equal('success');
      }
    );
  }
);

Then(/^I expect that '(.*)' contains the following:$/, (stack, data) => {
  switch (stack) {
    case 'subscribeStack':
      stack = getStack('subscribe');
      break;
    case 'publishStack':
      stack = getStack('publish');
      break;
    default:
      break;
  }

  cy.wrap(data.hashes()).each(($el, index, $list) => {
    expect(stack).to.contain($el.Message);
  });
});
