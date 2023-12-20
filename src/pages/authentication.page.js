import { Base } from './_base.page';
import { Table } from './element/table';

export class AuthenticationPage extends Base {
  get identifier() {
    return cy.xpath('//span[.="Accounts"]');
  }

  get accounts() {
    return new Table('table[role="table"]');
  }

  get addAccountIcon() {
    return cy.xpath('//mat-icon[.="add"]/ancestor::button');
  }

  get searchAccountIcon() {
    return cy.xpath('//mat-icon[.="search"]/ancestor::button');
  }

  get searchAccountInput() {
    return cy.get('input[placeholder="Search"]');
  }

  get accountNameInput() {
    return cy.get('input[formcontrolname="username"]');
  }

  get clientIdInput() {
    return cy.get('input[formcontrolname="clientId"]');
  }

  get accountPasswordInput() {
    return cy.get('input[formcontrolname="password"]');
  }
}
