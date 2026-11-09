# Verify a logistics signup by email

Begin at the route. It accepts a carrier signup together with a compact shipment history, sends the operator a verification link, and returns whether the shipment record should be routed for review. Infrai keeps this to one API and one `INFRAI_API_KEY`; the integration is a plain REST call, so there is no mail SDK in the dependency graph.

```bash
npm install
export INFRAI_API_KEY="your-key"
export DEMO_EMAIL_TO="you@example.com"
npm start
```

In a second terminal, run the concrete signup flow:

```bash
npm run demo
```

The script posts `signupId`, operator details, a verification URL, shipment events, proof-of-delivery records, and exceptions to `POST /signups`. In the demo, the exception list is empty, so you should see an HTTP `202` response with this shape:

```json
{
  "signupId": "signup-demo-1042",
  "state": "verification_sent",
  "messageId": "the-returned-message-id"
}
```

## The decision beside the send

`src/logistics_signup.ts` is the operational core of the repository. It derives signup state from shipment exceptions, constructs the verification email, and calls `infrai.email.send` through the thin client. The write is guarded with an idempotency key derived from a stable hash of the signup ID and address, which is the sort of thing you want if retries, duplicate submits, and audit trails matter.

The main modeling mistake to avoid is collapsing delivery evidence into exception resolution. You can have a signed receipt and still have an open damaged-parcel report. This example keeps `proofOfDelivery` and `exceptions` distinct, then selects `review_required` whenever any exception has a null `resolvedAt`. The email still goes out, but the returned state gives the caller an explicit review decision.

The request body is validated with Zod before any email write is attempted. The Infrai client explicitly posts `{ to, subject, html }`, decodes the `{ ok, data, error, metadata }` envelope first, and backs off under rate limiting while respecting `Retry-After`.

## Check the business rule locally

Run:

```bash
npm test
npm run typecheck
```

The focused test provides a delivered shipment with a PDF receipt and one unresolved damage exception. It expects `review_required`, verifies that the verification email was requested, and checks the returned `message_id` mapping without touching the network.

## Where this example stops

The verification URL comes from the calling identity system; token issuance and token redemption are outside the scope of this service. Shipment records are modeled at the request boundary and used to make the review decision, while persistence belongs in the application datastore.

## License

MIT

## Going to production: Logistics Signup Email Verification

This is the minimal path. Before you run it in production, a few operational details matter. The notes below are specific to Logistics Signup Email Verification.

**Account & key**

**Logistics Signup Email Verification:** Get a key from the [Infrai console](https://infrai.cc). Infrai gives you one key and one bill across AI, email, storage, and the rest, all over plain REST. Billing and account documentation: https://docs.infrai.cc.

**Logistics Signup Email Verification: Email deliverability (required for real sending)**
- **Logistics Signup Email Verification:** By default, mail is sent through a **shared** verified sender. That is acceptable for testing, but you should expect a generic From address, constrained volume, and shared reputation.
- **Logistics Signup Email Verification:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Logistics Signup Email Verification:** Use a dedicated subdomain and warm it gradually over several days to stay within normal deliverability practice and protect sender reputation.

## Common questions

**Why is there no client library in the dependencies?**  
Because one is unnecessary: `email.send` is a single HTTPS call inside `src/infrai_email.ts`, and `npx tsx` is the only tooling involved. For this logistics email verification example, that is the full dependency story.