import { Base } from './_base.page';

export class SecurityPage extends Base {
  get identifier() {
    return cy.xpath('//span[.="Accounts"]');
  }
}
