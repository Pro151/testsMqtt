class SideNav {
  get dashboard() {
    return cy.get('a[href="/dashboard"]').first();
  }

  get uns() {
    return cy.get('a[href="/uns"]').first();
  }

  get security() {
    return cy.get('a[href="/accounts"]').first();
  }

  get mqtt() {
    return cy.get('a[href="/broker"]').first();
  }

  get integrations() {
    return cy.get('a[href="/integrations"]').first();
  }

  get dataenricher() {
    return cy.xpath('//mat-icon[.="route"]').first();
  }

  getSubMenuItem(item) {
    return cy.xpath(
      `//span[normalize-space(text())="${item}"]/ancestor::mat-list-item`
    );
  }
}

export default new SideNav();
