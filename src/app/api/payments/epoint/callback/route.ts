import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
function signature(data: string, key: string) { return createHash("sha1").update(key + data + key).digest("base64"); }

export async function POST(request: Request) {
  const key = process.env.EPOINT_PRIVATE_KEY;
  if (!key) return NextResponse.json({ error: "Callback is not configured." }, { status: 503 });
  try {
    const form = await request.formData();
    const data = String(form.get("data") ?? "");
    const received = String(form.get("signature") ?? "");
    if (!data || !received) return NextResponse.json({ error: "Missing callback signature or data." }, { status: 400 });
    const expected = signature(data, key);
    const a = Buffer.from(received, "utf8"); const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
    const decoded = Buffer.from(data, "base64").toString("utf8");
    const result = JSON.parse(decoded) as { order_id?: string; status?: string; amount?: string|number; transaction?: string; bank_transaction?: string; currency?: string };
    if (!result.order_id || !result.status || result.amount === undefined) return NextResponse.json({ error: "Invalid callback payload." }, { status: 400 });
    const payment = await prisma.payment.findUnique({ where: { orderId: result.order_id } });
    if (!payment) return NextResponse.json({ error: "Unknown order." }, { status: 404 });
    if (Number(result.amount) !== Number(payment.amount) || (result.currency && result.currency !== "AZN")) return NextResponse.json({ error: "Amount or currency mismatch." }, { status: 400 });
    if (payment.status === "PAID") return NextResponse.json({ status: "ok" });
    if (result.status === "success") {
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: "PAID", providerTransaction: result.transaction ?? result.bank_transaction ?? payment.providerTransaction, paidAt: new Date() } }),
        prisma.launchApplication.update({ where: { id: payment.applicationId }, data: { status: "PAID", paymentStatus: "PAID", paymentReference: payment.orderId, paidAt: new Date() } }),
      ]);
    } else if (["failed", "error", "returned"].includes(result.status)) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: result.status.toUpperCase(), providerTransaction: result.transaction ?? result.bank_transaction ?? payment.providerTransaction } });
    }
    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("Epoint callback processing failed", error);
    return NextResponse.json({ error: "Callback processing failed." }, { status: 500 });
  }
}
