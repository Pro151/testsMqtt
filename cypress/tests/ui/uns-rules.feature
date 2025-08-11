Feature: IDE - UNS Rules - UI
    # Tests:
    #       Add rules to UNS structure

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        When I run 'accountCreate' mutation with username 'account{api_randint}'
        And I log in via API
        Then I reload the current page
    
    Scenario: Add rules to UNS structure #C3744649
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        And I open 'Configure' sub-menu item

        Then I click-wait on the firstOfFirstRules element on the 'Configure' page
        And I click-wait on the addNeweRule element on the 'Configure' page
        And I set-wait 'ABCCorp' text in the firstHirarchyRule element on the 'Configure' page
        And I click on the firstOfFirstRules element on the 'Configure' page

        Then I click-wait on the firstOfTenRules element on the 'Configure' page
        And I click-wait on the addNewRuleSecond element on the 'Configure' page
        And I set-wait 'TestSite1' text in the secondHirarchyRuleOne element on the 'Configure' page
        And I click-wait on the addNewRuleSecond element on the 'Configure' page
        And I set-wait 'TestSite2' text in the secondHirarchyRuleTwo element on the 'Configure' page
        And I click-wait on the firstOfTenRules element on the 'Configure' page

        Then I click-wait on the secondOfTenRules element on the 'Configure' page
        And I click-wait on the addNewRuleThird element on the 'Configure' page
        And I set-wait 'TestArea1' text in the thiredHirarchyRuleOne element on the 'Configure' page
        And I click-wait on the addNewRuleThird element on the 'Configure' page
        And I set-wait 'TestArea2' text in the thiredHirarchyRuleTwo element on the 'Configure' page
        And I click-wait on the secondOfTenRules element on the 'Configure' page

        Then I click on the saveRules element on the 'Configure' page
        And I reload the current page

    Scenario: Rename UNS structure #C3744650
        When I open 'UNS' menu item
        And I open 'Explore' sub-menu item
        And I open 'Configure' sub-menu item
        Then I click-wait on the unsStructure element on the 'Configure' page
        And I set-wait 'enterprise/site/area/productionunit/line' text in the unsStructure element on the 'Configure' page
        And I click-wait on the saveUns element on the 'Configure' page
        And I click-wait on the confirmSaveUnsStructure element on the 'Configure' page
        Then I reload the current page



