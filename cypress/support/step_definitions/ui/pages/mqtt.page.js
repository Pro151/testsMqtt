import { Base } from './_base.page';
import { Table } from './element/table';

export class MQTTPage extends Base {
  get identifier() {
    return cy.get('loop-broker');
  }

  //#region Broker info
  //#endregion

  //#region Clients
  get clients() {
    return new Table('table[role="table"]');
  }

  get searchClientsIcon() {
    return cy.get("button[mattooltip='Show filter']");
  }
  //#endregion

  //#region  Interfaces
  //#endregion
}
