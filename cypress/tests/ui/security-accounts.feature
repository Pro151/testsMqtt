Feature: IDE - Accounts - UI
    # Tests:
    #       Create an account

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        And I check that title element with 'Log In' text is displayed on the 'Login' page
        And I log in via API
        Then I reload the current page

    Scenario: Create an account #C3584049
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        When I open 'Security' menu item
        And I open 'Accounts' sub-menu item
        And I click on the addAccountIcon element on the 'Accounts' page
        And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
        Then I click-wait on the addButton element on the 'Accounts' page

        When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
        And I click-wait on the closeButton element on the 'Accounts' page
        And I reload the current page

        When I force-click on the searchIcon element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the searchInput element on the 'Accounts' page

        Then I verify that accounts table on the 'Accounts' page contains
        | Account Name         | Rules | Enabled              |
        | account[acc_randint] |       | check_circle_outline |
        
    
    Scenario: Create Litmus Edge activation token #C3584056
         When I open 'Security' menu item
         And I open 'Accounts' sub-menu item
         And I click-wait on the leActivationToken element on the 'Accounts' page
         Then I check that activationToken element with 'Activation Token' text is displayed on the 'Accounts' page
         And I click-wait on the copyButton element on the 'Accounts' page
         And I click on the closeButton element on the 'Accounts' page

    
                                          


        