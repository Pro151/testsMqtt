Feature: IDE - Account permissions - UI

    # Tests:
    #       Grant permissions on topics - Deny
    #       Grant permissions on topics - Publish
    #       Grant permissions on topics - Publish & Subscribe
    #       Grant permissions on topics - Subscribe

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        When I run 'accountCreate' mutation with username 'account{api_randint}'
        And I log in via API
        Then I reload the current page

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
