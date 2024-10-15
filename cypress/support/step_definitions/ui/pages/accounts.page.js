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

  /*get leActivationToken() {
    return cy.xpath("(//span[@class='mat-mdc-button-touch-target'])[13]");
  }  
    get actionThreeDot() {
    return cy.xpath("(//span[@class='mat-mdc-focus-indicator'])[15]");
  }*/

  get leActivationToken(){
    return cy.get('button:nth-of-type(3) > .mat-mdc-button-touch-target')
  }


  get actionThreeDot() {
    return cy.get('tr:nth-of-type(1) .mat-mdc-focus-indicator');
  }

  get regenToken() {
    return cy.xpath("//span[text()='Re-generate Token']");
  }
}
