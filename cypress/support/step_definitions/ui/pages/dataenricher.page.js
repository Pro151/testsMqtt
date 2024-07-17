import { Base } from './_base.page';

export class DataEnricherPage extends Base {
  get identifier() {
    return cy.get('loop-dashboard');
  }
}
