import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
async function businessForUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
}
export async function GET() {
  const user = await businessForUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const customers = await prisma.customer.findMany({ where: { businessId: user.businessId }, orderBy: { createdAt: "desc" }, take: 500 });
  return NextResponse.json({ customers });
}
export async function POST(request: Request) {
  const user = await businessForUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase() || null;
    if (name.length < 2 || name.length > 191 || phone.length < 5 || phone.length > 191 || (email && !/^\S+@\S+\.\S+$/.test(email))) return NextResponse.json({ error: "Please provide a valid customer name, phone and optional email." }, { status: 400 });
    const customer = await prisma.customer.create({ data: { businessId: user.businessId, name, phone, email } });
    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return NextResponse.json({ error: "A customer with this phone already exists in your business." }, { status: 409 });
    console.error("Customer create failed", error);
    return NextResponse.json({ error: "Customer could not be saved." }, { status: 500 });
  }
}
