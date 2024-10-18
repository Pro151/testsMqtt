Feature: IDE - Dashboard - UI
    # Tests:
    #       Check for client information on the dashboard (Connected/Disconnected)

    # Notes:
    # #C3987122 should be enabled after IDE-226 is fixed

    Background: Navigate to IDE
        Given I visit IDE 'dashboard' url
        And I check that title element with 'Log In' text is displayed on the 'Login' page
        And I log in via API
        Then I reload the current page
    
    @ignore
    Scenario: Check for client information on the dashboard (Connected/Disconnected) #C3987122
        Given I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        When I run 'accountCreate' mutation with username 'acc1{acc1_randint}'
        And I give 'Subscribe' permissions on '#' topic for 'acc1[acc1_randint]' account
        Then I run 'accountCreate' mutation with username 'acc2{acc2_randint}'
        And I give 'Subscribe' permissions on '#' topic for 'acc2[acc2_randint]' account
        And I wait 5 second-s
        Then I connect to the UNS using 'acc1[acc1_randint]' account
        And I connect to the UNS using 'acc2[acc2_randint]' account

        When I reload the current page
        And I check that title element with 'Dashboard' text is displayed on the 'Dashboard' page
        Then I check that clientsConnected element with '2' text is displayed on the 'Dashboard' page
        And I check that clientsDisconnected element with '0' text is displayed on the 'Dashboard' page
        And I check that column element with 'acc1[acc1_randint]' text is displayed on the 'Dashboard' page
        Then I verify that connectedClients table on the 'Dashboard' page contains
            | Account            | Status                        |
            | acc1[acc1_randint] | fiber_manual_record Connected |
            | acc2[acc2_randint] | fiber_manual_record Connected |

        Given I disconnect from the UNS using 'acc1[acc1_randint]' account
        And I disconnect from the UNS using 'acc2[acc2_randint]' account
        Then I wait 2 second-s

        When I reload the current page
        Then I check that clientsDisconnected element with '2' text is displayed on the 'Dashboard' page
        And I check that clientsConnected element with '0' text is displayed on the 'Dashboard' page