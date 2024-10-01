@integrations
Feature: IDE - Integrations - UI
    # Tests:
    #       Connect to remote Kafka using Plain auth

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
        And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
        Then I click on the logInButton element on the 'Login' page
        And I reset 'Kafka' integration connector
        And I wait 5 second-s

    Scenario: Connect to remote Kafka using Plain auth #C3679618
        When I open 'Integrations' menu item
        Then I click on the kafkaConnector element on the 'Integrations' page

        And I set 'env.KAFKA_URL' text in the listOfBrokersInput element on the 'Integrations' page
        And I set 'env.KAFKA_USERNAME' text in the usernameInput element on the 'Integrations' page
        And I set 'env.KAFKA_PASSWORD' text in the passwordInput element on the 'Integrations' page
        And I select 'Plain' option for 'AuthMethod' in the 'Integrations' page

        When I force-click on the addTopicMapping element on the 'Integrations' page
        And I set 'any' text in the inTopic element on the 'Integrations' page
        And I set 'env.KAFKA_TOPIC' text in the kafkaTopic element on the 'Integrations' page
        And I force-click on the saveMapping element on the 'Integrations' page
        And I click on the requireSSL element on the 'Integrations' page

        Then I click on the saveButton element on the 'Integrations' page
        And I check that message element with 'Connector saved' text is displayed on the 'Integrations' page

        When I wait-click on the kafkaConnectorToggle element on the 'Integrations' page
        Then I check that 'default' connector is in status 'Connected' on the 'Integrations' page
        And I reset 'Kafka' integration connector
        And I wait 5 second-s