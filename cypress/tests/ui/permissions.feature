Feature: IDE - Account permissions - UI

    # Note: Expand the tests on granting permissions. Check the actual permissions, publish, subscribe, deny

    # Tests:
    #       Add Deny permission to an account
    #       Add Publish permission to an account
    #       Add Publish & Subscribe permission to an account
    #       Add Subscribe permission to an account

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        When I run 'accountCreate' mutation with username 'account{api_randint}'
        And I log in via API
        Then I reload the current page

    Scenario: Add Deny permission to an account #C3412994
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Deny' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Add Publish permission to an account #C3412995
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Publish' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Add Publish & Subscribe permission to an account #C3412996
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Publish & Subscribe' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page

    Scenario: Add Subscribe permission to an account #C3412997
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        Then I select 'Unified' tab on the 'Explore' page

        When I click on the addPermission element on the 'Explore' page
        And I set 'topic{topic_randchar}' text in the topicInput element on the 'Explore' page
        And I select 'account[api_randint]' option for 'acctId' in the 'Explore' page
        And I select 'Subscribe' option for 'perm' in the 'Explore' page

        Then I click on the saveButton element on the 'Explore' page
        And I check that message element with 'Permission added' text is displayed on the 'Integrations' page
