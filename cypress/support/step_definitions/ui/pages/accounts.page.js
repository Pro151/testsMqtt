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
    return cy.xpath("//button[normalize-space()='key_vertical LE Activation Token']");
  }

  get generatedToken() {
    return cy.xpath("//input[@readonly='true']");
  }

  get desableButtonTableRow() {
    return cy.xpath("//span[normalize-space(text())='Disable']");
  }

  get enableButtonTableRow() {
    return cy.xpath("//span[normalize-space(text())='Enable']");
  }

  get resetPasswordTablerow() {
    return cy.xpath("//span[normalize-space(text())='Reset Password']");
  }

  get resetConfirmation() {
    return cy.xpath("//span[normalize-space(text())='Yes, reset']");
  }

  get editAccount() {
    return cy.xpath("//span[normalize-space(text())='Edit Account']");
  }

  get removeAccTableRow() {
    return cy.xpath("//span[normalize-space(text())='Remove']");
  }

  get removeAccConfirmation() {
    return cy.xpath("//span[normalize-space(text())='Yes, remove it']");
  }

  get disableAccountAccDetail() {
    return cy.xpath(
      "//span[contains(normalize-space(text()),'Disable account')]"
    );
  }

  get deleteAcccountAccDetails() {
    return cy.xpath(
      "//span[contains(normalize-space(text()),'Delete Account')]"
    );
  }

  get resetPasswordAccDetails() {
    return cy.xpath(
      "//span[contains(normalize-space(text()),'Reset password')]"
    );
  }

  actionMenu(accname) {
    return cy.xpath(
      `//a[normalize-space(.)="${accname}"]/ancestor::td/../td//button[.="more_vert"]`
    );
  }

  accDetailsLink(name) {
    return cy.xpath(
      `//a[contains(@class, "mat-mdc-tooltip-trigger") and normalize-space(.)="${name}"]`
    );
  }
}
