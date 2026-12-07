import { NextResponse } from "next/server";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function signature(data: string, privateKey: string) {
  return createHash("sha1").update(privateKey + data + privateKey).digest("base64");
}

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  const publicKey = process.env.EPOINT_PUBLIC_KEY;
  const privateKey = process.env.EPOINT_PRIVATE_KEY;
  const siteUrl = process.env.APP_BASE_URL;
  if (!publicKey || !privateKey || !siteUrl) {
    return NextResponse.json({ error: "Online payment is not configured yet. Please contact BIRLAB support." }, { status: 503 });
  }
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
    const app = await prisma.launchApplication.findUnique({ where: { businessId: user.businessId } });
    if (!app || !["MATERIALS_SUBMITTED", "READY_FOR_PAYMENT"].includes(app.status)) {
      return NextResponse.json({ error: "Submit your app materials before payment." }, { status: 409 });
    }
    const orderId = "BL-" + randomUUID();
    const payment = await prisma.payment.create({
      data: { businessId: user.businessId, applicationId: app.id, orderId, amount: app.setupFee, purpose: "SETUP_FEE", status: "PENDING" },
    });
    const payload = {
      public_key: publicKey,
      amount: String(app.setupFee),
      currency: "AZN",
      language: "az",
      order_id: orderId,
      description: "BIRLAB mobil tətbiq ilkin qurulum haqqı",
      success_redirect_url: siteUrl.replace(/\/$/, "") + "/launch/payment?result=success",
      error_redirect_url: siteUrl.replace(/\/$/, "") + "/launch/payment?result=failed",
    };
    const data = Buffer.from(JSON.stringify(payload)).toString("base64");
    const sig = signature(data, privateKey);
    const form = new URLSearchParams({ data, signature: sig });
    const response = await fetch("https://epoint.az/api/1/request", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form.toString(), cache: "no-store" });
    const result = await response.json();
    if (result.status !== "success" || typeof result.redirect_url !== "string" || !result.redirect_url.startsWith("https://")) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
      console.error("Epoint payment initiation rejected", result.trace_id, result.message);
      return NextResponse.json({ error: "Payment provider could not start checkout. Please retry or contact support." }, { status: 502 });
    }
    await prisma.payment.update({ where: { id: payment.id }, data: { providerTransaction: String(result.transaction ?? "") || null } });
    return NextResponse.json({ redirectUrl: result.redirect_url });
  } catch (error) {
    console.error("Checkout initiation failed", error);
    return NextResponse.json({ error: "Could not start payment. Please try again." }, { status: 500 });
  }
}
