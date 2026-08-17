import { createHash } from "node:crypto";
import { z } from "zod";
import { infrai, type EmailSendInput, type EmailSendResult } from "./infrai_email.js";

const shipmentEventSchema = z.object({
  code: z.enum(["picked_up", "in_transit", "delivered"]),
  occurredAt: z.string().datetime(),
  location: z.string().min(1),
});

const proofOfDeliverySchema = z.object({
  name: z.string().min(1),
  contentType: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  storageKey: z.string().min(1),
});

const shipmentExceptionSchema = z.object({
  kind: z.enum(["address_issue", "damaged_parcel", "recipient_unavailable"]),
  note: z.string().min(1),
  resolvedAt: z.string().datetime().nullable(),
});

export const logisticsSignupSchema = z.object({
  signupId: z.string().min(8),
  operatorName: z.string().min(1),
  email: z.string().email(),
  verificationUrl: z.string().url(),
  shipment: z.object({
    trackingNumber: z.string().min(1),
    events: z.array(shipmentEventSchema),
    proofOfDelivery: z.array(proofOfDeliverySchema),
    exceptions: z.array(shipmentExceptionSchema),
  }),
});

export type LogisticsSignup = z.infer<typeof logisticsSignupSchema>;
export type SignupState = "verification_sent" | "review_required";

export type SignupResult = {
  signupId: string;
  state: SignupState;
  messageId: string;
};

export type SendEmail = (
  input: EmailSendInput,
  idempotencyKey: string,
) => Promise<EmailSendResult>;

export function decideSignupState(signup: LogisticsSignup): SignupState {
  return signup.shipment.exceptions.some((item) => item.resolvedAt === null)
    ? "review_required"
    : "verification_sent";
}

export async function registerLogisticsOperator(
  signup: LogisticsSignup,
  sendEmail: SendEmail = infrai.email.send,
): Promise<SignupResult> {
  const state = decideSignupState(signup);
  const idempotencyKey = createHash("sha256")
    .update(`signup-verification:${signup.signupId}:${signup.email}`)
    .digest("hex");
  const delivery = await sendEmail(
    {
      to: signup.email,
      subject: `Verify your dispatch account, ${signup.operatorName}`,
      html: [
        `<h1>Confirm your dispatch email</h1>`,
        `<p>Your workspace for shipment ${signup.shipment.trackingNumber} is almost ready.</p>`,
        `<p><a href="${signup.verificationUrl}">Verify email address</a></p>`,
      ].join(""),
    },
    idempotencyKey,
  );

  return { signupId: signup.signupId, state, messageId: delivery.message_id };
}
