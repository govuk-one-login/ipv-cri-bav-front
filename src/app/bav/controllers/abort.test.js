const BaseController = require("hmpo-form-wizard").Controller;
const AbortController = require("./abort");
const { setupDefaultMocks } = require("../../../../test/utils/test-helpers");
const {
  API: {
    PATHS: { ABORT },
  },
} = require("../../../lib/config");

describe("AbortController", () => {
  let abortController;
  let req;
  let res;
  let next;

  beforeEach(() => {
    const setup = setupDefaultMocks();
    req = setup.req;
    res = setup.res;
    next = setup.next;

    abortController = new AbortController({ route: "/abort" });
  });

  it("should be an instance of BaseController", () => {
    expect(abortController).toBeInstanceOf(BaseController);
  });

  describe("#abortJourney", () => {
    it("should call abort endpoint successfully", async () => {
      await abortController.saveValues(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(req.customFetch).toHaveBeenCalledWith(ABORT, {
        method: "POST",
        jsonBody: { reason: "session_expired" },
        headers: {
          "txma-audit-encoded": "dummy-txma-header",
          "x-govuk-signin-session-id": req.session.tokenId,
        },
      });
    });

    it("should handle API call failure and call 'next' with the error", async () => {
      const error = new Error("Async error message");
      req.customFetch = jest.fn().mockRejectedValue(error);

      await abortController.saveValues(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
