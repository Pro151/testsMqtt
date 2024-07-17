Feature: IDE - Accounts - UI

  # Tests:
  #       Create an account

  Background: Navigate to IDE
    Given I visit IDE 'dashboard' url
    When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
    And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
    Then I click on the logInButton element on the 'Login' page

  Scenario: Create an account
    When I open 'Security' menu item
    And I open 'Accounts' sub-menu item
    And I click on the addAccountIcon element on the 'Accounts' page
    And I set 'account{acc_randint}' text in the accountNameInput element on the 'Accounts' page
    Then I click-wait on the addButton element on the 'Accounts' page

    When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Accounts' page
    And I click-wait on the closeButton element on the 'Accounts' page
    And I reload the current page

    When I force-click on the searchAccountIcon element on the 'Accounts' page
    And I set 'account[acc_randint]' text in the searchAccountInput element on the 'Accounts' page

    Then I verify that accounts table on the 'Accounts' page contains
      | Account Name         | Rules | Enabled              |
      | account[acc_randint] |       | check_circle_outline |
