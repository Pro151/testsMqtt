Feature: IDE - Accounts - API

  # Queries

  Scenario: Query - Get accounts
    Given I run 'accountCreate' mutation with username 'account{api_randint}'
    Then I expect that:
      | Check           | Condition | Value |
      | response.status | to.equal  | 200   |
    When I test 'Account' query with username 'account[api_randint]'
    Then I expect that:
      | Check                         | Condition        | Value      |
      | response.status               | to.equal         | 200        |
      | response.body                 | to.have.property | data       |
      | response.body.data            | to.have.property | account    |
      | response.body.data.account[0] | to.have.property | clients    |
      | response.body.data.account[0] | to.have.property | id         |
      | response.body.data.account[0] | to.have.property | username   |
      | response.body.data.account[0] | to.have.property | enabled    |
      | response.body.data.account[0] | to.have.property | rules      |
      | response.body.data.account[0] | to.have.property | __typename |

  # Mutations

  Scenario: Mutation - Create an account
    Given I test 'accountCreate' mutation with username 'account{api_randint}'
    And I expect that:
      | Check                            | Condition        | Value         |
      | response.status                  | to.equal         | 200           |
      | response.body                    | to.have.property | data          |
      | response.body.data               | to.have.property | accountCreate |
      | response.body.data.accountCreate | to.have.property | password      |

  Scenario: Mutation - Update an account with new password
    Given I run 'accountCreate' mutation with username 'account{api_randint}'
    Then I expect that:
      | Check           | Condition | Value |
      | response.status | to.equal  | 200   |

    When I test 'accountUpdate' mutation with username 'account[api_randint]'
    Then I expect that:
      | Check                                             | Condition        | Value                |
      | response.status                                   | to.equal         | 200                  |
      | response.body                                     | to.have.property | data                 |
      | response.body.data                                | to.have.property | accountUpdate        |
      | response.body.data.accountUpdate                  | to.have.property | password             |
      | response.body.data.accountUpdate.account.username | to.equal         | account[api_randint] |

    And I compare old data with the new data expecting that:
      | Check                                                | Condition    | Value                                                |
      | responseOld.body.data.accountCreate.account.username | to.equal     | responseNew.body.data.accountUpdate.account.username |
      | responseOld.body.data.accountCreate.password         | to.not.equal | responseNew.body.data.accountUpdate.password         |