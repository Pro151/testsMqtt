import { Base } from './_base.page';

export class DashboardPage extends Base {
  get identifier() {
    return cy.get('loop-dashboard');
  }

  get clientsConnected() {
    return cy.xpath(
      '//p[contains(.,"Clients Connected")]/following-sibling::h5'
    );
  }

  get clientsDisconnected() {
    return cy.xpath(
      '//p[contains(.,"Clients Disconnected")]/following-sibling::h5'
    );
  }
}
