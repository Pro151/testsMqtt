import { LoginPage } from '../login.page.js';
import { DashboardPage } from '../dashboard.page';
import { UNSExplorePage } from '../uns.page.js';
import { SecurityPage } from '../security.page';
import { MQTTPage } from '../mqtt.page.js';
import { DataEnricherPage } from '../dataenricher.page.js';

//#region subMenu pages
import { AuthenticationPage } from '../authentication.page.js';
import { IntegrationsPage } from '../integrations.page.js';
//#endregion

export function getFromFactory(page) {
  page = page.toLowerCase();
  switch (page) {
    case 'login':
      page = new LoginPage();
      break;
    case 'dashboard':
      page = new DashboardPage();
      break;
    case 'security':
      page = new SecurityPage();
      break;
    case 'mqtt':
      page = new MQTTPage();
      break;
    case 'integrations':
      page = new IntegrationsPage();
      break;
    case 'dataenricher':
      page = new DataEnricherPage();
      break;
    //#region subMenu
    case 'authentication':
      page = new AuthenticationPage();
      break;
    case 'explore':
      page = new UNSExplorePage();
      break;
    //#endregion

    default:
      break;
  }
  return page;
}
