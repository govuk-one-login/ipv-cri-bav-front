const BaseController = require("hmpo-form-wizard").Controller;
const NameInfoController = require("./nameInfo.js");
const { setupDefaultMocks } = require("../../../../test/utils/test-helpers.js");
const {
  API: {
    PATHS: { GET_NAME_INFO, GET_NAME_INFO_DECRYPT_KEY },
  },
} = require("../../../lib/config");

jest.mock("node-rsa", () => {
  return jest.fn().mockImplementation(() => ({
    decrypt: () => JSON.stringify({ name: "Jason Smith" }),
  }));
});

describe("NameInfoController", () => {
  const nameInfoController = new NameInfoController({ route: "/test" });
  let req;
  let res;
  let next;

  beforeEach(() => {
    const setup = setupDefaultMocks();
    req = setup.req;
    res = setup.res;
    next = setup.next;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should be an instance of BaseController", () => {
    expect(nameInfoController).toBeInstanceOf(BaseController);
  });

  describe("saveValues", () => {
    it("should retrieve, decrypt and save fullName info to sessionModel", async () => {
      const encryptedResponse = {
        text: jest.fn().mockResolvedValue("encrypted-name"),
      };

      const decryptKeyResponse = {
        json: jest.fn().mockResolvedValue({ key: "dummy-key" }),
      };

      req.customFetch
        .mockResolvedValueOnce(encryptedResponse)
        .mockResolvedValueOnce(decryptKeyResponse);

      var decryptedName = "Jason Smith";

      await nameInfoController.saveValues(req, res, next);

      const fullName = req.sessionModel.get("fullName");
      expect(fullName).toEqual(decryptedName);
      expect(req.customFetch).toHaveBeenNthCalledWith(1, GET_NAME_INFO, {
        method: "GET",
        headers: {
          "txma-audit-encoded": "dummy-txma-header",
          "x-govuk-signin-session-id": req.session.tokenId,
        },
      });
      expect(req.customFetch).toHaveBeenNthCalledWith(
        2,
        GET_NAME_INFO_DECRYPT_KEY,
        {
          method: "GET",
          headers: {
            "txma-audit-encoded": "dummy-txma-header",
          },
        },
      );
    });
  });
});
