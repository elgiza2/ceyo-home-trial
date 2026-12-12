import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

export const confirmWhatsAppChannel = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ code: z.string().regex(/^[a-f0-9]{64}$/i) }).parse(input))
  .handler(async ({ data }) => {
    const { authenticate } = await import("@/lib/ceyo/auth.server");
    const { userId } = await authenticate(getRequest());
    const { confirmWhatsAppLink } = await import("./whatsapp.server");
    return confirmWhatsAppLink(userId, data.code);
  });
