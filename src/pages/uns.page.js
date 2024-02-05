import { Base } from './_base.page';
import { Table } from './element/table';

export class UNSExplorePage extends Base {
  get identifier() {
    return cy.xpath('//span[.="Explore UNS"]');
  }

  get uns() {
    return new Table('table[role="table"]');
  }

  get topicFilter() {
    return cy.get('button[mattooltip="Show filter"]');
  }

  get filterInput() {
    return cy.get('input[placeholder="Search"]');
  }

  get addPermission() {
    return cy.xpath("//button[.='person_add']");
  }

  get topicInput() {
    return cy.get('input[formcontrolname="path"]');
  }
}
