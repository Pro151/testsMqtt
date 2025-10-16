import { Base } from './_base.page';

export class IntegrationsPage extends Base {
  get identifier() {
    return cy.get('loop-integrations');
  }

  get kafkaConnector() {
    return cy.xpath('//p[.=" localhost:9092 "]/../h2');
  }

  get listOfBrokersInput() {
    return cy.xpath('//input[@placeholder="Enter list of brokers"]');
  }

  get usernameInput() {
    return cy.xpath('//input[@formcontrolname="Username"]');
  }

  get passwordInput() {
    return cy.xpath('//input[@formcontrolname="Password"]');
  }

  get inTopic() {
    return cy.xpath('//input[@formcontrolname="InTopic"]');
  }

  get kafkaTopic() {
    return cy.xpath('//input[@formcontrolname="OutTopic"]');
  }

  get saveMapping() {
    return cy.xpath('//button/mat-icon[.="save"]');
  }

  get requireSSL() {
    return cy.xpath(
      '//mat-slide-toggle[@formcontrolname="RequireSsl"]//button[@role="switch"]'
    );
  }

  get addTopicMapping() {
    return cy.xpath('//button/mat-icon[.="add"]');
  }

  get saveButton() {
    return cy.xpath('//button[@type="submit"]');
  }

  get kafkaConnectorToggle() {
    return cy.xpath(
      '//button[@role="switch" and contains(@class, "mdc-switch")]'
    );
  }

  getConnectorStatus(id, status) {
    return cy.xpath(
      `//div[contains(@class, "tag") and contains(text(),"${status}")]`,
      { timeout: 20000 }
    );
  }
}
