@integrations
Feature: IDE - Integrations - UI

  # Tests:
  #       Setup Kafka integration and enable connector
  #       Send messages to MQTT and receive on Kafka

  Background: Navigate to IDE
    Given I visit IDE 'dashboard' url
    When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
    And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
    Then I click on the logInButton element on the 'Login' page
    And I reset 'Kafka' integration connector
    And I wait 5 second-s

  Scenario: Setup Kafka integration and enable connector
    When I open 'Integrations' menu item
    Then I click on the kafkaConnector element on the 'Integrations' page

    And I set 'env.KAFKA_URL' text in the listOfBrokersInput element on the 'Integrations' page
    And I set 'env.KAFKA_USERNAME' text in the usernameInput element on the 'Integrations' page
    And I set 'env.KAFKA_PASSWORD' text in the passwordInput element on the 'Integrations' page
    And I select 'Plain' option for 'AuthMethod' in the 'Integrations' page
    And I set 'env.KAFKA_TOPIC' text in the topicInput element on the 'Integrations' page
    And I click on the requireSSL element on the 'Integrations' page
    Then I click on the saveButton element on the 'Integrations' page
    And I check that message element with 'Connector saved' text is displayed on the 'Integrations' page

    When I wait-click on the kafkaConnectorToggle element on the 'Integrations' page
    Then I check that 'Kafka Connector' connector is in status 'Connected' on the 'Integrations' page
    And I reset 'Kafka' integration connector
    And I wait 5 second-s

  Scenario: Send messages to MQTT and receive on Kafka
    Given I configure 'Kafka' integration connector using
      | Key        | Value              |
      | Enabled    | true               |
      | Brokers    | env.KAFKA_URL      |
      | Topic      | env.KAFKA_TOPIC    |
      | Username   | env.KAFKA_USERNAME |
      | Password   | env.KAFKA_PASSWORD |
      | RequireSsl | True               |
    When I run 'accountCreate' mutation with username 'account{api_randint}'
    And I give 'Publish' permissions on 'topic{topic_randchar}' topic for 'account[api_randint]' account
    Then I add 'Kafka' bridge on 'topic[topic_randchar]' topic publishing to 'env.KAFKA_TOPIC' remote topic
    And I wait 10 second-s
    # Use wait and allow system and UI to process API steps, permissions on the bridge specifically
    When I open 'Integrations' menu item
    And I check that 'Kafka Connector' connector is in status 'Connected' on the 'Integrations' page
    Then I subscribe to Kafka with default configuration
    And I wait 10 second-s
    # Allow connector some time to connect to the broker
    When I send message '{"msg":"kafkaConnector","value":1}' to 'topic[topic_randchar]' topic using 'account[api_randint]' account
    And I send message '{"msg":"kafkaConnectorReceiver","value":2}' to 'topic[topic_randchar]' topic using 'account[api_randint]' account
    And I send message '{"msg":"cypressTest","value":3}' to 'topic[topic_randchar]' topic using 'account[api_randint]' account
    And I wait 5 second-s
    # Allow system and UI to process API steps for messsages
    Then I expect that Kafka received the following
      | Message                                    |
      | {"msg":"kafkaConnector","value":1}         |
      | {"msg":"kafkaConnectorReceiver","value":2} |
      | {"msg":"cypressTest","value":3}            |
    And I reset 'Kafka' integration connector
