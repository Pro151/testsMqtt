import { Base } from './_base.page';
import { Table } from './element/table';

export class AccountsPage extends Base {
  get identifier() {
    return cy.xpath('//span[.="Accounts"]');
  }

  get accounts() {
    return new Table('table[role="table"]');
  }

  get addAccountIcon() {
    return cy.xpath('//mat-icon[.="add"]/ancestor::button');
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

  get leActivationToken() {
    return cy.xpath('//mat-icon[.="vpn_key"]/ancestor::button');
  }

  get activationToken() {
    return cy.xpath("//label/mat-label[text()='Activation Token']");
  }

  get generatedToken() {
    return cy.xpath("//input[@readonly='true']");
  }
}
