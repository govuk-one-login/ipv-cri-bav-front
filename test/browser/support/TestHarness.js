const BAV_COP_REQUEST_SENT_SCHEMA = require("../support/BAV_COP_REQUEST_SENT_SCHEMA.json");
const BAV_COP_RESPONSE_RECEIVED_SCHEMA = require("../support/BAV_COP_RESPONSE_RECEIVED_SCHEMA.json");
const BAV_CRI_END_SCHEMA = require("../support/BAV_CRI_END_SCHEMA.json");
const BAV_CRI_START_SCHEMA = require("../support/BAV_CRI_START_SCHEMA.json");
const BAV_CRI_VC_ISSUED_SCHEMA = require("../support/BAV_CRI_VC_ISSUED_SCHEMA.json");
const BAV_CRI_SESSION_ABORTED_SCHEMA = require("../support/BAV_CRI_SESSION_ABORTED_SCHEMA.json");
const BAV_EXPERIAN_REQUEST_SENT_SCHEMA = require("../support/BAV_EXPERIAN_REQUEST_SENT_SCHEMA.json");
const BAV_EXPERIAN_RESPONSE_RECEIVED_SCHEMA = require("../support/BAV_EXPERIAN_RESPONSE_RECEIVED_SCHEMA.json");
const { createSignedFetcher } = require("aws-sigv4-fetch");
const { fromNodeProviderChain } = require("@aws-sdk/credential-providers");
const { unmarshall } = require("@aws-sdk/util-dynamodb");
const { XMLParser } = require("fast-xml-parser");
const { expect } = require("@playwright/test");
const Ajv = require("ajv").default;
const AjvFormats = require("ajv-formats");
const ajv = new Ajv({ strictTuples: false });
ajv.addSchema(BAV_COP_REQUEST_SENT_SCHEMA, "BAV_COP_REQUEST_SENT_SCHEMA");
ajv.addSchema(
  BAV_COP_RESPONSE_RECEIVED_SCHEMA,
  "BAV_COP_RESPONSE_RECEIVED_SCHEMA",
);
ajv.addSchema(BAV_CRI_END_SCHEMA, "BAV_CRI_END_SCHEMA");
ajv.addSchema(BAV_CRI_START_SCHEMA, "BAV_CRI_START_SCHEMA");
ajv.addSchema(BAV_CRI_VC_ISSUED_SCHEMA, "BAV_CRI_VC_ISSUED_SCHEMA");
ajv.addSchema(BAV_CRI_SESSION_ABORTED_SCHEMA, "BAV_CRI_SESSION_ABORTED_SCHEMA");
ajv.addSchema(
  BAV_EXPERIAN_REQUEST_SENT_SCHEMA,
  "BAV_EXPERIAN_REQUEST_SENT_SCHEMA",
);
ajv.addSchema(
  BAV_EXPERIAN_RESPONSE_RECEIVED_SCHEMA,
  "BAV_EXPERIAN_RESPONSE_RECEIVED_SCHEMA",
);

AjvFormats(ajv);

module.exports = class TestHarness {
  constructor(baseUrl = process.env["TEST_HARNESS_URL"]) {
    this.baseUrl = baseUrl;
    this.signedFetch = createSignedFetcher({
      service: "execute-api",
      region: "eu-west-2",
      credentials: fromNodeProviderChain({
        timeout: 1000,
        maxRetries: 0,
      }),
    });
  }

  async getSessionByAuthCode(authCode) {
    const getItemResponse = await this.signedFetch(
      `${this.baseUrl}/getSessionByAuthCode/` +
        process.env["SESSION_TABLE"] +
        "/" +
        authCode,
    );
    const parsedResponse = await getItemResponse.json();
    return unmarshall(parsedResponse.Items[0]);
  }

  async getSessionByState(state) {
    try {
      const getItemResponse = await this.signedFetch(
        `${this.baseUrl}/getSessionByState/` +
          process.env["SESSION_TABLE"] +
          "/" +
          state,
      );
      const parsedResponse = await getItemResponse.json();
      return unmarshall(parsedResponse.Items[0]);
    } catch (error) {
      return error;
    }
  }

  async getSqsEventList(folder, prefix, txmaEventSize) {
    let keys;
    let keyList;
    let i;
    do {
      const listObjectsResponse = await this.signedFetch(
        `${this.baseUrl}/bucket/?prefix=${encodeURIComponent(folder + prefix)}`,
      );
      const listObjectsResponseText = await listObjectsResponse.text();
      const xmlParser = new XMLParser();
      const listObjectsParsedResponse = xmlParser.parse(
        listObjectsResponseText,
      );
      if (!listObjectsParsedResponse?.ListBucketResult?.Contents) {
        return undefined;
      }
      keys = listObjectsParsedResponse?.ListBucketResult?.Contents;
      console.log(listObjectsParsedResponse?.ListBucketResult?.Contents);
      keyList = [];
      for (i = 0; i < keys.length; i++) {
        keyList.push(
          listObjectsParsedResponse?.ListBucketResult?.Contents.at(i).Key,
        );
      }
    } while (keys.length < txmaEventSize);
    return keyList;
  }

  async getTxMAEventData(keyList) {
    let obj = {};
    let i;
    for (i = 0; i < keyList.length; i++) {
      const txmaEventBody = await this.signedFetch(
        `${this.baseUrl}/object/` + keyList[i],
        {},
      );
      const txmaEventBodyJson = await txmaEventBody.json();
      const eventName = txmaEventBodyJson.event_name;
      obj[eventName] = txmaEventBodyJson;
    }
    return obj;
  }

  async validateTxMAEventData(allTxmaEventBodies, eventName, schemaName) {
    const currentEventBody = allTxmaEventBodies[eventName];

    if (currentEventBody?.event_name) {
      try {
        const validate = ajv.getSchema(schemaName);
        if (validate) {
          expect(validate(currentEventBody)).toBe(true);
        } else {
          throw new Error(`Could not find schema ${schemaName}`);
        }
      } catch (error) {
        console.error(`Error validating ${eventName} event`, error);
        throw error;
      }
    } else {
      throw new Error(
        `No event found in the test harness for ${eventName} event`,
      );
    }
  }
};
