import _ from 'underscore';

export class Table {
  constructor(loc) {
    this.loc = loc;
  }

  //#region mat-table
  getHeaders(focusedHeaders) {
    let headers = [];
    return cy
      .get(this.loc)
      .find('mat-header-row > mat-header-cell')
      .each((el, i) => {
        let txt = el.text().trim();
        if (focusedHeaders.includes(txt) === true) {
          headers.push({
            index: i,
            header: txt
          });
        }
      })
      .then(() => {
        return headers;
      });
  }

  getTableData(h) {
    let table = [];
    return cy
      .get(this.loc)
      .find('mat-row')
      .each((row) => {
        let obj = {};
        _.each(h, (entry) => {
          let columnTxt = row
            .find(`mat-cell:nth-child(${entry.index + 1})`)
            .text()
            .trim();
          obj[entry.header] = columnTxt;
        });
        table.push(obj);
      })
      .then(() => {
        return table;
      });
  }
  //#endregion

  //#region table
  getHeadersStd(focusedHeaders) {
    let headers = [];
    return cy
      .get(this.loc)
      .find('thead > tr > th')
      .each((el, i) => {
        let txt = el.text().trim();
        if (focusedHeaders.includes(txt) === true) {
          headers.push({
            index: i,
            header: txt
          });
        }
      })
      .then(() => {
        return headers;
      });
  }

  getTableDataStd(h) {
    let table = [];
    return cy
      .get(this.loc)
      .find('tbody > tr')
      .each((row) => {
        let obj = {};
        _.each(h, (entry) => {
          let columnTxt = row
            .find(`td:nth-child(${entry.index + 1})`)
            .text()
            .trim();
          obj[entry.header] = columnTxt;
        });
        table.push(obj);
      })
      .then(() => {
        return table;
      });
  }
  //#endregion
}
