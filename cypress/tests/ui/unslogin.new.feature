Feature: IDE - Login - UI
    Scenario: Log in to Litmus UNS

        Given I visit IDE 'dashboard' url
        When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
        And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
        Then I click on the logInButton element on the 'Login' page
        When I open 'Security' menu item
