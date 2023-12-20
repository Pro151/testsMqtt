Feature: Accounts

  Background: Navigate to IDE
    Given I visit IDE 'dashboard' url
    When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
    And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
    Then I click on the logInButton element on the 'Login' page

  Scenario Outline: IDE - Create an account
    When I open 'Security' menu item
    And I open 'Authentication' sub-menu item
    Then I click on the addAccountIcon element on the 'Authentication' page
    And I set 'account{acc_randint}' text in the accountNameInput element on the 'Authentication' page
    And I set 'account[acc_randint]' text in the clientIdInput element on the 'Authentication' page
    And I click-wait on the addButton element on the 'Authentication' page
    When I copy-to-clipboard as 'account[acc_randint]' from accountPasswordInput element on the 'Authentication' page
    And I click on the closeButton element on the 'Authentication' page

    Then I verify that accounts table on the 'Authentication' page contains
      | Account Name         | Rules | Enabled              | 
      | account[acc_randint] |       | check_circle_outline | 