Feature: IDE - UNS - UI

    # Note: Expand the tests on granting permissions. Check the actual permissions, publish, subscribe, deny

    # Tests:
    #       Grant permissions on topics - Deny
    #       Grant permissions on topics - Publish
    #       Grant permissions on topics - Publish & Subscribe
    #       Grant permissions on topics - Subscribe
    #       Send messages to MQTT - Publish
    #       Receive messages from MQTT - Subscribe
    #       Verify UNS structure created for 'enterprise/site/area/productionunit'

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
        And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
        Then I click on the logInButton element on the 'Login' page
        And I run 'accountCreate' mutation with username 'account{api_randint}'

    Scenario: Grant permissions on topics - Deny
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Deny' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Grant permissions on topics - Publish
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Publish' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Grant permissions on topics - Publish & Subscribe
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Publish & Subscribe' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Grant permissions on topics - Subscribe
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Subscribe' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Send messages to MQTT - Publish
        When I give 'PublishSubscribe' permissions on 'topic{topic_randchar}' topic for 'account[api_randint]' account
        And I send message '{"msg":"test","value":1}' to 'topic[topic_randchar]' topic using 'account[api_randint]' account
        And I send message '{"datatype":"float","value":31.9456462032}' to 'topic[topic_randchar]' topic using 'account[api_randint]' account
        And I send message '{"deviceId":"cypressExecutor","description":"runner","value":3}' to 'topic[topic_randchar]' topic using 'account[api_randint]' account
        And I wait 5 second-s
        # Use wait and allow system and UI to process API steps
        Then I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        And I select 'Unified' tab on the 'Explore' page
        Then I verify that uns table on the 'Explore' page contains
            | Name                                | Class      | Access control policy       |
            | chevron_right topic[topic_randchar] | enterprise | account[api_randint] cancel |
        And I expect that 'publishStack' contains the following:
            | Message                                                         |
            | {"msg":"test","value":1}                                        |
            | {"datatype":"float","value":31.9456462032}                      |
            | {"deviceId":"cypressExecutor","description":"runner","value":3} |

    Scenario: Receive messages from MQTT - Subscribe
        When I give 'PublishSubscribe' permissions on 'topic{topic_randchar}' topic for 'account[api_randint]' account
        And I receive message '{"msg":"subscribe","value":3}' in 'topic[topic_randchar]' topic using 'account[api_randint]' account
        And I receive message '{"datatype":"int","value":2}' in 'topic[topic_randchar]' topic using 'account[api_randint]' account
        And I receive message '{"deviceId":"nodeProgram","description":"executor","value":1}' in 'topic[topic_randchar]' topic using 'account[api_randint]' account
        And I wait 5 second-s
        # Use wait and allow system and UI to process API steps
        Then I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        And I select 'Unified' tab on the 'Explore' page
        Then I verify that uns table on the 'Explore' page contains
            | Name                                | Class      | Access control policy       |
            | chevron_right topic[topic_randchar] | enterprise | account[api_randint] cancel |
        And I expect that 'subscribeStack' contains the following:
            | Message                                                       |
            | {"msg":"subscribe","value":3}                                 |
            | {"datatype":"int","value":2}                                  |
            | {"deviceId":"nodeProgram","description":"executor","value":1} |

    Scenario: Verify UNS structure created for 'enterprise/site/area/productionunit'
        When I give 'Publish' permissions on 'root/level1/level2/level3' topic for 'account[api_randint]' account
        And I give 'Publish' permissions on 'cypress/cucumber/structure' topic for 'account[api_randint]' account
        And I give 'Publish' permissions on 'node/script' topic for 'account[api_randint]' account
        And I give 'Publish' permissions on 'terminal' topic for 'account[api_randint]' account

        Then I send message '{"msg":"uns","value":1}' to 'root/level1/level2/level3' topic using 'account[api_randint]' account
        And I send message '{"msg":"uns","value":2}' to 'cypress/cucumber/structure' topic using 'account[api_randint]' account
        And I send message '{"msg":"uns","value":3}' to 'node/script' topic using 'account[api_randint]' account
        And I send message '{"msg":"uns","value":3}' to 'terminal' topic using 'account[api_randint]' account
        And I wait 5 second-s
        # Use wait and allow system and UI to process API steps
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        And I select 'Unified' tab on the 'Explore' page
        Then I click on the topicFilter element on the 'Explore' page
        And I set 'root' text in the filterInput element on the 'Explore' page
        And I verify that uns table on the 'Explore' page contains
            | Name               | Class          | Access control policy       |
            | expand_more level3 | productionunit | account[api_randint] cancel |

        Then I set 'cypress' text in the filterInput element on the 'Explore' page
        And I verify that uns table on the 'Explore' page contains
            | Name                  | Class | Access control policy       |
            | expand_more structure | area  | account[api_randint] cancel |

        Then I set 'node' text in the filterInput element on the 'Explore' page
        And I verify that uns table on the 'Explore' page contains
            | Name               | Class | Access control policy       |
            | expand_more script | site  | account[api_randint] cancel |

        Then I set 'terminal' text in the filterInput element on the 'Explore' page
        And I verify that uns table on the 'Explore' page contains
            | Name                 | Class      | Access control policy       |
            | expand_more terminal | enterprise | account[api_randint] cancel |