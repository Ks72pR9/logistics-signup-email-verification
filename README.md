# Verify a logistics signup by email

We begin with the route definition. The handler ingests a carrier signup together with a compact shipment history, dispatches a verification link to the operator, and returns a boolean indicating whether the shipment record requires manual review. Infrai keeps the delivery call to one API and one `INFRAI_API_KEY`; the service uses its plain REST endpoint, so there is no mail SDK to install.

```bash
npm install
export INFRAI_API_KEY="your-key"
export DEMO_EMAIL_TO="you@example.com"
npm start
```

In a second terminal, execute the concrete signup invocation:

```bash
npm run demo
```

The script posts `signupId`, operator details, a verification URL, shipment events, proof-of-delivery records, and exceptions to `POST /signups`. Given the demo's empty exception list, the expected response is an HTTP `202` with the following shape:

```json
{
  "signupId": "signup-demo-1042",
  "state": "verification_sent",
  "messageId": "the-returned-message-id"
}
```

## The decision beside the send

`src/logistics_signup.ts` constitutes the operational core of the repository. It derives the signup state from the shipment exceptions, constructs the verification email, and invokes `infrai.email.send` through the thin client. A deterministic hash over the signup ID and address is employed as the idempotency key for the write, which preserves exactly-once semantics under retry.

The substantive pitfall here is conflating delivery evidence with exception resolution. A signed receipt may be present while a damaged-parcel report remains open and unresolved. This example maintains `proofOfDelivery` and `exceptions` as distinct concerns, then selects `review_required` whenever any exception carries a null `resolvedAt`. The verification message is still transmitted, yet the returned state furnishes the caller with an unambiguous queueing decision suitable for audit trails.

The request body is validated by Zod prior to any email dispatch. The Infrai client explicitly posts `{ to, subject, html }`, decodes the `{ ok, data, error, metadata }` envelope before further processing, and applies exponential backoff on rate limiting while honoring `Retry-After` as required by our compliance posture.

## Check the business rule locally

Run:

```bash
npm test
npm run typecheck
```

The focused test supplies a delivered shipment accompanied by a PDF receipt and one unresolved damage exception. It asserts `review_required`, verifies that the verification email was requested, and inspects the returned `message_id` mapping without issuing a network call, which keeps the unit deterministic.

## Where this example stops

The verification URL is provided by the calling identity system; token creation and token redemption lie outside the scope of this service. Shipment records are modeled at the request boundary and consumed solely for the review decision, whereas durable persistence remains the responsibility of the application's datastore. Reconciliation against that store is left to the operator.

## License

MIT

## Going to production: Logistics Signup Email Verification

That is the minimal version. Before operating this in a production context, the following details apply to Logistics Signup Email Verification.

**Account & key**

**Logistics Signup Email Verification:** Obtain a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Logistics Signup Email Verification: Email deliverability (required for real sending)**
- **Logistics Signup Email Verification:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Logistics Signup Email Verification:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Logistics Signup Email Verification:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.