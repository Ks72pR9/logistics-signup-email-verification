import { createServer } from "node:http";
import { ZodError } from "zod";
import { InfraiError } from "./infrai_email.js";
import { logisticsSignupSchema, registerLogisticsOperator } from "./logistics_signup.js";

const port = Number(process.env.PORT ?? 3000);

function writeJson(response: import("node:http").ServerResponse, status: number, value: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/signups") {
    writeJson(response, 404, { error: "Route not found" });
    return;
  }

  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const signup = logisticsSignupSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    const result = await registerLogisticsOperator(signup);
    writeJson(response, 202, result);
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) {
      writeJson(response, 400, { error: "Invalid signup request" });
      return;
    }
    if (error instanceof InfraiError) {
      const status = error.status >= 400 && error.status < 500 ? error.status : 502;
      writeJson(response, status, { error: error.code, message: error.message });
      return;
    }
    writeJson(response, 500, { error: "Unable to process signup" });
  }
});

server.listen(port, () => {
  console.log(`Logistics signup service listening on http://localhost:${port}`);
});
