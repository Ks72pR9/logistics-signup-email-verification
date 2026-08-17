import assert from "node:assert/strict";
import test from "node:test";
import { logisticsSignupSchema, registerLogisticsOperator } from "../src/logistics_signup.js";

test("an unresolved shipment exception sends verification and requires review", async () => {
  const signup = logisticsSignupSchema.parse({
    signupId: "signup-test-1042",
    operatorName: "Mina",
    email: "mina@example.com",
    verificationUrl: "https://dispatch.example/verify?token=test-token",
    shipment: {
      trackingNumber: "PKG-2048",
      events: [
        { code: "delivered", occurredAt: "2026-08-17T10:15:00.000Z", location: "Suzhou" },
      ],
      proofOfDelivery: [
        { name: "signed-receipt.pdf", contentType: "application/pdf", storageKey: "pod/PKG-2048.pdf" },
      ],
      exceptions: [
        { kind: "damaged_parcel", note: "Outer carton marked", resolvedAt: null },
      ],
    },
  });
  let sentSubject = "";

  const result = await registerLogisticsOperator(signup, async (email, idempotencyKey) => {
    sentSubject = email.subject;
    assert.equal(idempotencyKey.length, 64);
    return { message_id: "msg_test_1042" };
  });

  assert.equal(result.state, "review_required");
  assert.equal(result.messageId, "msg_test_1042");
  assert.match(sentSubject, /Verify your dispatch account/);
});
