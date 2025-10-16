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
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I click on the addAccountIcon element on the 'Accounts' page
        And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
        Then I click-wait on the addButton element on the 'Accounts' page

        When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
        And I click on the closeButton element on the 'Accounts' page
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        Then I verify that accounts table on the 'Accounts' page contains
            | Account Name         | Rules | Enabled              |
            | account[acc_randint] |       | check_circle_outline |

    Scenario: Create Litmus Edge activation token #C3584056
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I click-wait on the leActivationToken element on the 'Accounts' page
        Then I check that generatedToken element value contains 'eyJvbmVUaW1lVG9rZW4iOi' text on the 'Accounts' page
        And I click on the closeButton element on the 'Accounts' page

    Scenario: Disable an account via table row menu #C3584053
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I click on 'account[acc_randint]' actionMenu button in the 'Accounts' page
        And I click on the desableButtonTableRow element on the 'Accounts' page
        Then I reload the current page

    Scenario: Enable an account via table row menu #C3584055
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I click on 'account[acc_randint]' actionMenu button in the 'Accounts' page
        And I click on the enableButtonTableRow element on the 'Accounts' page
        Then I reload the current page

    Scenario: Reset account password via table row menu #C3584052

        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I click on 'account[acc_randint]' actionMenu button in the 'Accounts' page
        And I click on the resetPasswordTablerow element on the 'Accounts' page
        And I click on the resetConfirmation element on the 'Accounts' page
        Then I reload the current page

    Scenario: Delete/remove an account via table row menu #C3584054

        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I click on 'account[acc_randint]' actionMenu button in the 'Accounts' page
        And I click on the removeAccTableRow element on the 'Accounts' page
        And I click on the removeAccConfirmation element on the 'Accounts' page
        Then I reload the current page

    Scenario: Edit account via table row menu #C3757325

        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I click on the addAccountIcon element on the 'Accounts' page
        And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
        Then I click-wait on the addButton element on the 'Accounts' page

        When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
        And I click on the closeButton element on the 'Accounts' page
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I click on 'account[acc_randint]' actionMenu button in the 'Accounts' page
        And I click-wait on the editAccount element on the 'Accounts' page
        Then I reload the current page

    Scenario: Reset account password from account details #C3757326
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I click on the addAccountIcon element on the 'Accounts' page
        And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
        Then I click-wait on the addButton element on the 'Accounts' page

        When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
        And I click on the closeButton element on the 'Accounts' page
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I open 'account[acc_randint]' account details in the 'Accounts' page
        And I click on the resetPasswordAccDetails element on the 'Accounts' page
        And I click on the resetConfirmation element on the 'Accounts' page
        Then I reload the current page

    Scenario: Disable account from account details #C3757327
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I click on the addAccountIcon element on the 'Accounts' page
        And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
        Then I click-wait on the addButton element on the 'Accounts' page

        When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
        And I click on the closeButton element on the 'Accounts' page
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I open 'account[acc_randint]' account details in the 'Accounts' page
        And I click on the disableAccountAccDetail element on the 'Accounts' page
        Then I reload the current page

    Scenario: Delete account from account details #C3757328
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        #When I open 'Security' menu item
        When I open 'MQTT' menu item
        And I open 'Accounts' sub-menu item
        And I click on the addAccountIcon element on the 'Accounts' page
        And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
        Then I click-wait on the addButton element on the 'Accounts' page

        When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
        And I click on the closeButton element on the 'Accounts' page
        And I reload the current page

        When I force-click on the accountSearch element on the 'Accounts' page
        And I set 'account[acc_randint]' text in the accountSearch element on the 'Accounts' page
        When I open 'account[acc_randint]' account details in the 'Accounts' page
        And I click on the deleteAcccountAccDetails element on the 'Accounts' page
        And I click on the removeAccConfirmation element on the 'Accounts' page
        Then I reload the current page
