import { Base } from './_base.page';
import { Table } from './element/table';

export class UNSConfigurePage extends Base {
  get identifier() {
    return cy.xpath("//span[normalize-space(text())='UNS Configuration']");
  }

  get configure() {
    return new Table('table[role="table"]');
  }

  get firstOfFirstRules() {
    return cy.xpath("//mat-panel-title[contains(text(), '1.')]");
  }

  get addNeweRule() {
    return cy.xpath("//span[text()=' Add new rule ']");
  }

  get firstHirarchyRule() {
    return cy.xpath("//input[@placeholder='Add allowed value']");
  }

  get firstOfTenRules() {
    return cy.xpath("//mat-panel-title[contains(text(), '2.')]");
  }

  get addNewRuleSecond() {
    return cy.xpath(
      "//mat-expansion-panel[.//mat-panel-title[contains(text(), '2.')]]//span[text()=' Add new rule ']"
    );
  }

  get secondHirarchyRuleOne() {
    return cy.xpath(
      "//mat-expansion-panel[.//mat-panel-title[contains(text(), '2.')]]//mat-label[contains(text(), 'Rule 1')]/following::input[@placeholder='Add allowed value']"
    );
  }

  get secondHirarchyRuleTwo() {
    return cy.xpath(
      "//mat-expansion-panel[.//mat-panel-title[contains(text(), '2.')]]//mat-label[contains(text(), 'Rule 2')]/following::input[@placeholder='Add allowed value']"
    );
  }

  get secondOfTenRules() {
    return cy.xpath("//mat-panel-title[contains(text(), '3.')]");
  }

  get addNewRuleThird() {
    return cy.xpath(
      "//mat-expansion-panel[.//mat-panel-title[contains(text(), '3.')]]//span[text()=' Add new rule ']"
    );
  }

  get thiredHirarchyRuleOne() {
    return cy.xpath(
      "//mat-expansion-panel[.//mat-panel-title[contains(text(), '3.')]]//mat-label[contains(text(), 'Rule 1')]/following::input[@placeholder='Add allowed value']"
    );
  }

  get thiredHirarchyRuleTwo() {
    return cy.xpath(
      "//mat-expansion-panel[.//mat-panel-title[contains(text(), '3.')]]//mat-label[contains(text(), 'Rule 2')]/following::input[@placeholder='Add allowed value']"
    );
  }

  get saveRules() {
    return cy.xpath("//span[text()=' Save rules ']");
  }

  get unsStructure() {
    return cy.xpath(
      "//input[contains(@class, 'mat-mdc-input-element') and @formcontrolname='uns']"
    );
  }

  get saveUns() {
    return cy.xpath("//span[normalize-space()='Save UNS']");
  }

  get confirmSaveUnsStructure() {
    return cy.xpath("//span[text()=' Yes, change ']");
  }
}
