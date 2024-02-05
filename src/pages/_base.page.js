export class Base {
  get saveButton() {
    return cy.xpath('//span[text()="Save"]/ancestor::button');
  }

  get closeButton() {
    return cy.xpath('//span[text()="Close"]/ancestor::button');
  }

  get addButton() {
    return cy.xpath('//span[normalize-space(.)="Add"]/ancestor::button');
  }

  get message() {
    return cy.xpath('//simple-snack-bar/div');
  }

  selectTab(tabName) {
    cy.get("div[role='tab']").each(($el) => {
      if ($el.text() === tabName) {
        cy.wrap($el).click().wait(Cypress.env('wait1'));
      }
    });
  }

  selectOption(option, identifier) {
    cy.get(`mat-select[formcontrolname='${identifier}']`)
      .click()
      .wait(Cypress.env('wait1'));
    cy.get("mat-option[role='option']").each(($el) => {
      if ($el.text().trim() === option) {
        cy.wrap($el).click().wait(Cypress.env('wait1'));
      }
    });
  }
}
