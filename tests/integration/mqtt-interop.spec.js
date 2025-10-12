import testV311Connectivity from './mqtt-interop/v311-connectivity.js';
import testV311Qos from './mqtt-interop/v311-qos.js';
import testV311Session from './mqtt-interop/v311-session.js';
import testV311Wildcards from './mqtt-interop/v311-wildcards.js';
import testV5SessionExpiry from './mqtt-interop/v5-session-expiry.js';
import testV5UserProperties from './mqtt-interop/v5-user-properties.js';
import testV5FlowControl from './mqtt-interop/v5-flow-control.js';
import testV5TopicAliases from './mqtt-interop/v5-topic-aliases.js';
import testV5SubscriptionIds from './mqtt-interop/v5-subscription-ids.js';

export default function () {
  describe('MQTT v3.1.1 Protocol', function () {
    describe('Connectivity', function () {
      testV311Connectivity();
    });

    describe('QoS Levels', function () {
      testV311Qos();
    });

    describe('Session Management', function () {
      testV311Session();
    });

    describe('Topic Wildcards', function () {
      testV311Wildcards();
    });
  });

  describe('MQTT v5 Protocol', function () {
    describe('Session Expiry', function () {
      testV5SessionExpiry();
    });

    describe('User Properties', function () {
      testV5UserProperties();
    });

    describe('Flow Control', function () {
      testV5FlowControl();
    });

    describe('Topic Aliases', function () {
      testV5TopicAliases();
    });

    describe('Subscription Identifiers', function () {
      testV5SubscriptionIds();
    });
  });
}
