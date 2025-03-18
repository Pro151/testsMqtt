import { Base } from './_base.page';

export class LoginPage extends Base {
  get identifier() {
    return cy.get('div[class="login-pf-page"]');
  }

  get title() {
    return cy.get('#kc-page-title');
  }

  get usernameInput() {
    return cy.get('input[placeholder="Enter your Username or Email"]');
  }

  get changePwMessage() {
    return 'span[class="kc-feedback-text"]';
  }

  get changePwInput() {
    return cy.get('input[name="password-new"]');
  }

  get confirmChangePwInput() {
    return cy.get('input[name="password-confirm"]');
  }

  get passwordInput() {
    return cy.get('input[placeholder="Enter your Password"]');
  }

  get logInButton() {
    return cy.get('input[name="login"]');
  }

  get submitButton() {
    return cy.get('input[value="Submit"]');
  }
}
