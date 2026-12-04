const { Controller: BaseController } = require("hmpo-form-wizard");
const { API } = require("../../../lib/config");
const rsa = require("node-rsa");
const {
  createPersonalDataHeaders,
} = require("@govuk-one-login/frontend-passthrough-headers");

class NameInfoController extends BaseController {
  async saveValues(req, res, next) {
    try {
      const encryptedJSON = await this.getNameInfo(req.customFetch, req);
      const key = await this.getDecryptKey(req.customFetch, req);
      const decryptKey = new rsa(key);
      const decryptedJSON = decryptKey.decrypt(encryptedJSON, "utf8");
      const decryptedObject = JSON.parse(decryptedJSON);
      const decryptedName = decryptedObject.name;

      req.sessionModel.set("fullName", decryptedName);
    } catch (error) {
      console.log("Failed to fetch or decrypt full name ", error);
      next(error);
    }

    super.saveValues(req, res, next);
  }

  async getNameInfo(customFetch, req) {
    const headers = {
      "x-govuk-signin-session-id": req.session.tokenId,
      ...createPersonalDataHeaders(
        `${API.BASE_URL}${API.PATHS.GET_NAME_INFO}`,
        req,
      ),
    };
    const res = await customFetch(`${API.PATHS.GET_NAME_INFO}`, {
      method: "GET",
      headers,
    });
    const data = await res.text();
    return data;
  }

  async getDecryptKey(customFetch, req) {
    const headers = {
      ...createPersonalDataHeaders(
        `${API.BASE_URL}${API.PATHS.GET_NAME_INFO_DECRYPT_KEY}`,
        req,
      ),
    };
    const res = await customFetch(`${API.PATHS.GET_NAME_INFO_DECRYPT_KEY}`, {
      method: "GET",
      headers,
    });
    const data = await res.json();
    return data.key;
  }
}

module.exports = NameInfoController;
