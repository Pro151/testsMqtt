import testV311Connectivity from './mqtt-interop/v311-connectivity.js';
import testV311Qos from './mqtt-interop/v311-qos.js';
import testV311Session from './mqtt-interop/v311-session.js';
import testV311Wildcards from './mqtt-interop/v311-wildcards.js';
import testV311Retained from './mqtt-interop/v311-retained.js';
import testV311Will from './mqtt-interop/v311-will.js';
import testV311ConnectionFailure from './mqtt-interop/v311-connection-failure.js';
import testV311ConnectionLost from './mqtt-interop/v311-connection-lost.js';
import testV311Subscribe from './mqtt-interop/v311-subscribe.js';
import testV5SessionExpiry from './mqtt-interop/v5-session-expiry.js';
/*import testV5UserProperties from './mqtt-interop/v5-user-properties.js';
import testV5FlowControl from './mqtt-interop/v5-flow-control.js';
import testV5TopicAliases from './mqtt-interop/v5-topic-aliases.js';
import testV5SubscriptionIds from './mqtt-interop/v5-subscription-ids.js';
import testV5Retained from './mqtt-interop/v5-retained.js';
import testV5Will from './mqtt-interop/v5-will.js';*/
import testV5MessageExpiry from './mqtt-interop/v5-message-expiry.js';
/*import testV5PayloadFormat from './mqtt-interop/v5-payload-format.js';
import testV5SubscribeOptions from './mqtt-interop/v5-subscribe-options.js';
import testV5RequestResponse from './mqtt-interop/v5-request-response.js';
import testV5SharedSubscriptions from './mqtt-interop/v5-shared-subscriptions.js';
import testV5OfflineQueueing from './mqtt-interop/v5-offline-queueing.js';
import testV5ZeroClientId from './mqtt-interop/v5-zero-clientid.js';*/
import testV311Utf8 from './mqtt-interop/v311-utf8.js';
//import testV5ServerTopicAlias from './mqtt-interop/v5-server-topic-alias.js';
import testV5SessionTakeoverGap from './mqtt-interop/v5-session-takeover-gap.js';
import testV5ContentType from './mqtt-interop/v5-content-type.js';
/*import testV5RetainHandling from './mqtt-interop/v5-retain-handling.js';
import testV5AssignedClientId from './mqtt-interop/v5-assigned-clientid.js';
import testV5MaxPacketSizeRejection from './mqtt-interop/v5-max-packet-size-rejection.js';
import testV5ReasonCodes from './mqtt-interop/v5-reason-codes.js';*/
import testV311QosDowngrade from './mqtt-interop/v311-qos-downgrade.js';
import testV5DuplicateClientId from './mqtt-interop/v5-duplicate-clientid.js';
import testV5LargePayload from './mqtt-interop/v5-large-payload.js';
//import testV5CleanStartSession from './mqtt-interop/v5-clean-start-session.js';
import testV5AclWildcardPermissions from './mqtt-interop/v5-acl-wildcard-permissions.js';
import testV5AclPublishDenied from './mqtt-interop/v5-acl-publish-denied.js';

export default function () {
  describe('MQTT v3.1.1 Protocol', function () {
    describe('Connectivity', function () {
      testV311Connectivity();
    });

    describe('QoS Levels', function () {
      testV311Qos();
    });

    describe('QoS Downgrade', function () {
      testV311QosDowngrade();
    });

    describe('Session Management', function () {
      testV311Session();
    });

    describe('Topic Wildcards', function () {
      testV311Wildcards();
    });

    describe('Retained Messages', function () {
      testV311Retained();
    });

    describe('Will Messages', function () {
      testV311Will();
    });

    describe('Connection Failure', function () {
      testV311ConnectionFailure();
    });

    describe('Connection Lost', function () {
      testV311ConnectionLost();
    });

    describe('Subscribe/Unsubscribe', function () {
      testV311Subscribe();
    });

    describe('UTF-8 Validation', function () {
      testV311Utf8();
    });
  });

  describe('MQTT v5 Protocol', function () {
    describe('Session Expiry', function () {
      testV5SessionExpiry();
    });
/*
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

    describe('Retained Messages', function () {
      testV5Retained();
    });

    describe('Will Messages', function () {
      testV5Will();
    });
*/
    describe('Message Expiry', function () {
      testV5MessageExpiry();
    });
/*
    describe('Payload Format', function () {
      testV5PayloadFormat();
    });

    describe('Subscribe Options', function () {
      testV5SubscribeOptions();
    });

    describe('Request/Response Pattern', function () {
      testV5RequestResponse();
    });

    describe('Shared Subscriptions', function () {
      testV5SharedSubscriptions();
    });

    describe('Offline Message Queueing', function () {
      testV5OfflineQueueing();
    });

    describe('Zero-Length Client ID', function () {
      testV5ZeroClientId();
    });

    describe('Server Topic Alias', function () {
      testV5ServerTopicAlias();
    });
*/
    describe('Session Takeover Message Gap', function () {
      testV5SessionTakeoverGap();
    });

    describe('Content Type Property', function () {
      testV5ContentType();
    });

    /*describe('Retain Handling Options', function () {
      testV5RetainHandling();
    });

    describe('Assigned Client ID', function () {
      testV5AssignedClientId();
    });

    describe('Maximum Packet Size Rejection', function () {
      testV5MaxPacketSizeRejection();
    });

    describe('Reason Codes and Strings', function () {
      testV5ReasonCodes();
    });
*/
    describe('Duplicate Client ID Handling', function () {
      testV5DuplicateClientId();
    });

    describe('Large Payload Handling', function () {
      testV5LargePayload();
    });
/*
   describe('Clean Start Session Management', function () {
      testV5CleanStartSession();
    });*/

    describe('ACL Wildcard Permissions', function () {
      testV5AclWildcardPermissions();
    });

    describe('ACL Publish Authorization', function () {
      testV5AclPublishDenied();
    });
  });
}
