import "reflect-metadata";
import { describe, it, expect } from "vitest";
import { ValidationPipe } from "@nestjs/common";
import { SubscribeDto } from "./notifications.controller.js";

/** Same options as the global pipe in `main.ts`. */
const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });

/** What `JSON.stringify(PushSubscription)` gives the server. */
const body = (extra: Record<string, unknown>) => ({
  subscription: {
    endpoint: "https://fcm.googleapis.com/fcm/send/abc",
    keys: { p256dh: "key", auth: "secret" },
    ...extra,
  },
  hour: 20,
  timezone: "Asia/Ho_Chi_Minh",
});

const run = (value: unknown) => pipe.transform(value, { type: "body", metatype: SubscribeDto });

describe("SubscribeDto", () => {
  it.each([null, 1_800_000_000_000])("accepts the browser's expirationTime %s", async (expirationTime) => {
    await expect(run(body({ expirationTime }))).resolves.toBeInstanceOf(SubscribeDto);
  });

  it("still rejects unknown subscription fields", async () => {
    await expect(run(body({ owner: "someone" }))).rejects.toThrow();
  });
});
