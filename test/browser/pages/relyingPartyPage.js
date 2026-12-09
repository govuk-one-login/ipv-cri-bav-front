module.exports = class PlaywrightDevPage {
  /**
   * @param {import('@playwright/test').Page} page
   *
   */

  constructor(page) {
    this.page = page;
  }

  async goto(claim) {
    if (process.env.CUSTOM_FE_URL)
      claim.frontendURL = process.env.CUSTOM_FE_URL;
    const postRequest = await this.page.request.post(
      process.env.IPV_STUB_URL + "start",
      { data: claim },
    );
    const response = await postRequest.json();
    await this.page.goto(response.AuthorizeLocation);
  }
};
