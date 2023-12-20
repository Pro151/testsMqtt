import { Base } from './_base.page';

export class DashboardPage extends Base {
  get identifier() {
    return cy.get('loop-dashboard');
  }
}
