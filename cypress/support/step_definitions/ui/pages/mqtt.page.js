import { Base } from './_base.page';

export class MQTTPage extends Base {
  get identifier() {
    return cy.get('loop-dashboard');
  }
}
