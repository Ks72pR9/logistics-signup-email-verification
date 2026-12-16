# Verify a logistics signup by email

Start with the route. It accepts a carrier signup alongside a small shipment history, sends the operator a verification link, and reports whether the shipment record needs review. Infrai keeps the delivery call to one API and one `INFRAI_API_KEY`; the service uses its plain REST endpoint, so there is no mail SDK to install.

```bash
npm install
export INFRAI_API_KEY="your-key"
export DEMO_EMAIL_TO="you@example.com"
npm start
```

In a second terminal, run the concrete signup:

```bash
npm run demo
```

The script posts `signupId`, operator details, a verification URL, shipment events, proof-of-delivery records, and exceptions to `POST /signups`. With the demo's empty exception list, expect an HTTP `202` response shaped like this:

```json
{
  "signupId": "signup-demo-1042",
  "state": "verification_sent",
  "messageId": "the-returned-message-id"
}
```

## The decision beside the send

`src/logistics_signup.ts` is the working center of the repository. It derives the signup state from the shipment exceptions, builds the verification email, and calls `infrai.email.send` through the thin client. A stable hash of the signup ID and address becomes the idempotency key for the write.

The one real gotcha is treating delivery evidence as the same thing as exception resolution. A signed receipt may exist while a damaged-parcel report is still open. This example keeps `proofOfDelivery` and `exceptions` separate, then chooses `review_required` whenever any exception has a null `resolvedAt`. The verification message still goes out, while the returned state gives the caller a clear queueing decision.

The request body is parsed by Zod before any email is sent. The Infrai client explicitly posts `{ to, subject, html }`, decodes the `{ ok, data, error, metadata }` envelope first, and backs off on rate limiting while honoring `Retry-After`.

## Check the business rule locally

Run:

```bash
npm test
npm run typecheck
```

The focused test supplies a delivered shipment with a PDF receipt and one unresolved damage exception. It expects `review_required`, confirms that the verification email was requested, and checks the returned `message_id` mapping without making a network call.

## Where this example stops

The verification URL is supplied by the calling identity system; token creation and token redemption are outside this service. Shipment records are modeled at the request boundary and used for the review decision, while persistence belongs in the application's datastore.

## License

MIT

## Going to production: Logistics Signup Email Verification

That's the minimal version. Before running this for real: The details below apply to Logistics Signup Email Verification.

**Account & key**

**Logistics Signup Email Verification:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Logistics Signup Email Verification: Email deliverability (required for real sending)**
- **Logistics Signup Email Verification:** By default mail goes through a **shared** verified sender — fine for tests, but generic From + limited volume + shared reputation.
- **Logistics Signup Email Verification:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Logistics Signup Email Verification:** Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.

## Common questions

**Why is there no client library in the dependencies?**  
One is not needed: `email.send` is a single HTTPS call inside `src/infrai_email.ts`, and `npx tsx` is the only tooling involved. For a logistics email verification example that is the entire dependency story.

**How much of this is reusable?**  
`src/infrai_email.ts` is the only part worth copying; everything else exists to make the example runnable on its own.
