const response = await fetch("http://localhost:3000/signups", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    signupId: "signup-demo-1042",
    operatorName: "Mina",
    email: process.env.DEMO_EMAIL_TO ?? "mina@example.com",
    verificationUrl: "https://dispatch.example/verify?token=demo-token",
    shipment: {
      trackingNumber: "PKG-2048",
      events: [
        { code: "picked_up", occurredAt: "2026-08-17T08:00:00.000Z", location: "Shanghai" },
        { code: "in_transit", occurredAt: "2026-08-17T10:15:00.000Z", location: "Suzhou" },
      ],
      proofOfDelivery: [],
      exceptions: [],
    },
  }),
});

console.log(response.status, await response.json());

export {};
