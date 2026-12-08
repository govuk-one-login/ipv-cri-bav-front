module.exports = class PlaywrightDevPage {
  /**
   * @param {import('@playwright/test').Page} page
   *
   */

  constructor(page) {
    this.page = page;
  }

  async goto(claim) {
    const commonExpress = require("@govuk-one-login/di-ipv-cri-common-express"); 
    const customFetch= commonExpress.lib.customFetch; 
    if (process.env.CUSTOM_FE_URL)
      claim.frontendURL = process.env.CUSTOM_FE_URL;
    const postRequest = await customFetch(process.env.IPV_STUB_URL + "start", { 
      method: "POST",
      jsonBody: claim, 
    }); 

    await this.page.goto(postRequest.data.AuthorizeLocation);
  }
};
