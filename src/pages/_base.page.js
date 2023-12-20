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

  selectTab(tabName) {
    cy.get("div[role='tab']").each(($el) => {
      if ($el.text() === tabName) {
        cy.wrap($el).click().wait(Cypress.env('wait1'));
      }
    });
  }
}
