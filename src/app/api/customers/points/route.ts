import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
    const body = await request.json();
    const customerId = String(body.customerId ?? "").trim();
    const type = String(body.type ?? "").toUpperCase();
    const points = Number(body.points);
    const note = String(body.note ?? "").trim().slice(0, 500) || null;
    if (!customerId || !Number.isSafeInteger(points) || points <= 0 || !["EARN", "REDEEM", "ADJUST"].includes(type)) return NextResponse.json({ error: "Provide a customer, valid transaction type and positive whole points." }, { status: 400 });
    const customer = await prisma.customer.findFirst({ where: { id: customerId, businessId: user.businessId }, select: { id: true, pointsBalance: true } });
    if (!customer) return NextResponse.json({ error: "Customer not found in your business." }, { status: 404 });
    const delta = type === "REDEEM" ? -points : points;
    if (customer.pointsBalance + delta < 0) return NextResponse.json({ error: "Customer does not have enough points to redeem." }, { status: 409 });
    const [updated] = await prisma.$transaction([
      prisma.customer.update({ where: { id: customer.id }, data: { pointsBalance: { increment: delta } } }),
      prisma.pointsTransaction.create({ data: { customerId: customer.id, type: type as "EARN"|"REDEEM"|"ADJUST", points: delta, note } }),
    ]);
    return NextResponse.json({ customer: updated }, { status: 200 });
  } catch (error) {
    console.error("Points transaction failed", error);
    return NextResponse.json({ error: "Points could not be updated." }, { status: 500 });
  }
}
