Feature: IDE - Login - UI
    # Tests:
    #       Verify password change on initial system log in
    #       Verify successful login and dashboard redirection
    @ignore
    Scenario: Verify password change on initial system log in #C3679604
        Given I visit IDE 'dashboard' url
        When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
        And I set 'admin' text in the passwordInput element on the 'Login' page
        And I click on the logInButton element on the 'Login' page
        Then I try to change the password to 'env.TEST_PASSWORD' on initial 'Login' page
        And I open 'Security' menu item

    Scenario: Verify successful login and dashboard redirection #C3584046
        Given I visit IDE 'dashboard' url
        When I set 'env.TEST_USERNAME' text in the usernameInput element on the 'Login' page
        And I set 'env.TEST_PASSWORD' text in the passwordInput element on the 'Login' page
        Then I click on the logInButton element on the 'Login' page
        #And I open 'Security' menu item
        And I open 'MQTT' menu item