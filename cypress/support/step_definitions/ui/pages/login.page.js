import { Base } from './_base.page';

export class LoginPage extends Base {
  get identifier() {
    return cy.get('div[class="login-pf-page"]');
  }

  get usernameInput() {
    return cy.get('input[placeholder="Enter username"]');
  }

  get passwordInput() {
    return cy.get('input[placeholder="Enter password"]');
  }

  get logInButton() {
    return cy.get('input[name="login"]');
  }
}
