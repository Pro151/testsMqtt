import { Base } from './_base.page';

export class UNSPage extends Base {
  get identifier() {
    return cy.get('loop-dashboard');
  }
}
