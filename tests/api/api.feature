Feature: IDE - Accounts - API

# Queries

  Scenario Outline: Query - Get accounts
    Given I run 'accountCreate' mutation with username 'account{api_randint}' expecting that:
      | Check           | Condition | Value |
      | response.status | to.equal  | 200   |
    Then I test 'Account' query with username 'account[api_randint]' expecting that:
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

Scenario Outline: Mutation - Create an account
  Given I test 'accountCreate' mutation with username 'account{api_randint}' expecting that:
    | Check                            | Condition        | Value         |
    | response.status                  | to.equal         | 200           |
    | response.body                    | to.have.property | data          |
    | response.body.data               | to.have.property | accountCreate |
    | response.body.data.accountCreate | to.have.property | password      |