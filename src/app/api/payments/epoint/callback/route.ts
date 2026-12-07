import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function signature(data: string, privateKey: string) {
  return createHash("sha1").update(privateKey + data + privateKey).digest("base64");
}

export async function POST(request: Request) {
  const privateKey = process.env.EPOINT_PRIVATE_KEY;
  if (!privateKey) return NextResponse.json({ error: "Payment callback is not configured." }, { status: 503 });
  try {
    const form = await request.formData();
    const data = String(form.get("data") ?? "");
    const receivedSignature = String(form.get("signature") ?? "");
    const expectedSignature = signature(data, privateKey);
    const a = Buffer.from(receivedSignature);
    const b = Buffer.from(expectedSignature);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
    }
    const decoded = Buffer.from(data, "base64").toString("utf8");
    const result = JSON.parse(decoded) as { order_id?: string; status?: string; amount?: string | number; transaction?: string };
    if (!result.order_id || !result.status) return NextResponse.json({ error: "Invalid callback payload." }, { status: 400 });
    const payment = await prisma.payment.findUnique({ where: { orderId: result.order_id }, include: { application: true } });
    if (!payment) return NextResponse.json({ error: "Unknown order." }, { status: 404 });
    if (Number(result.amount) !== Number(payment.amount)) return NextResponse.json({ error: "Amount mismatch." }, { status: 400 });
    if (result.status === "success") {
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: "PAID", providerTransaction: result.transaction ?? payment.providerTransaction, paidAt: new Date() } }),
        prisma.launchApplication.update({ where: { id: payment.applicationId }, data: { status: "PAID", paymentStatus: "PAID", paymentReference: payment.orderId, paidAt: new Date() } }),
      ]);
    } else {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", providerTransaction: result.transaction ?? payment.providerTransaction } });
    }
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("Epoint callback failed", error);
    return NextResponse.json({ error: "Callback processing failed." }, { status: 500 });
  }
}
