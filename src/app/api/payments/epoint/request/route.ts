import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const sign = (data: string, key: string) => createHash("sha1").update(key + data + key).digest("base64");

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const publicKey = process.env.EPOINT_PUBLIC_KEY;
  const privateKey = process.env.EPOINT_PRIVATE_KEY;
  const baseUrl = process.env.APP_BASE_URL;
  if (!publicKey || !privateKey || !baseUrl) return NextResponse.json({ error: "Payment provider is not configured yet." }, { status: 503 });
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
    const application = await prisma.launchApplication.findUnique({ where: { businessId: user.businessId } });
    if (!application) return NextResponse.json({ error: "Submit application materials first." }, { status: 400 });
    if (application.paymentStatus === "PAID" || application.status === "PAID" || application.status === "PUBLISHED") return NextResponse.json({ error: "This application is already paid." }, { status: 409 });
    const orderId = "bir-" + randomUUID();
    const payment = await prisma.payment.create({ data: { businessId: user.businessId, applicationId: application.id, orderId, amount: application.setupFee, currency: "AZN", purpose: "SETUP_FEE", status: "PENDING" } });
    const payload = { public_key: publicKey, amount: String(application.setupFee), currency: "AZN", language: "az", order_id: orderId, description: "BIRLAB app launch setup fee", success_redirect_url: baseUrl + "/launch/payment?result=return", error_redirect_url: baseUrl + "/launch/payment?result=error", result_url: baseUrl + "/api/payments/epoint/callback" };
    const data = Buffer.from(JSON.stringify(payload)).toString("base64");
    const signature = sign(data, privateKey);
    const response = await fetch("https://epoint.az/api/1/request", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ data, signature }) });
    const result = await response.json();
    if (result.status !== "success" || !result.redirect_url) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
      return NextResponse.json({ error: result.message || "Epoint checkout could not be created." }, { status: 502 });
    }
    return NextResponse.json({ redirectUrl: result.redirect_url });
  } catch (error) {
    console.error("Epoint checkout init failed", error);
    return NextResponse.json({ error: "Unable to start checkout." }, { status: 500 });
  }
}
