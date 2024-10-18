import { Base } from './_base.page';
import { Table } from './element/table';

export class DashboardPage extends Base {
  get identifier() {
    return cy.get('loop-dashboard');
  }

  get title() {
    return cy.xpath('//loop-dashboard//span[.="Dashboard"]');
  }

  get connectedClients() {
    return new Table('table[matsortactive="lastSeen"]');
  }

  get column() {
    return cy.get('td');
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
