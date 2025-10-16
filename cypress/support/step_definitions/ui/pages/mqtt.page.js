import { Base } from './_base.page';
import { Table } from './element/table';

export class MQTTPage extends Base {
  get identifier() {
    return cy.get('loop-broker');
  }

  //#region Broker info
  //#endregion

  //#region Clients
  get title() {
    return cy.xpath('//loop-header-switcher//span[.="Clients"]');
  }

  get clients() {
    return new Table('table[role="table"]');
  }

  get searchClientsIcon() {
    //return cy.get("button[mattooltip='Show filter']");
    return cy.get("//mat-list-item[.//mat-icon[@data-mat-icon-name='mqtt']]");
  }
  //#endregion

  //#region  Interfaces
  //#endregion
}
