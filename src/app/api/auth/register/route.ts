import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const businessName = String(body.businessName ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const voen = String(body.voen ?? "").replace(/\\D/g, "");
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!name || !businessName || !phone || !/^\\d{10}$/.test(voen) || !/^\\S+@\\S+\\.\\S+$/.test(email) || password.length < 8) {
      return NextResponse.json({ error: "Please provide valid account and business details." }, { status: 400 });
    }

    const [emailExists, voenExists] = await Promise.all([
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
      prisma.business.findUnique({ where: { voen }, select: { id: true } }),
    ]);
    if (emailExists) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    if (voenExists) return NextResponse.json({ error: "A business with this VOEN already exists." }, { status: 409 });

    const passwordHash = await hash(password, 12);
    const business = await prisma.business.create({
      data: {
        name: businessName,
        phone,
        voen,
        users: { create: { name, email, passwordHash, role: "OWNER" } },
      },
      include: { users: { select: { id: true, name: true, email: true } } },
    });
    const user = business.users[0];
    await createSession(user.id);
    return NextResponse.json({ user, business: { id: business.id, name: business.name } }, { status: 201 });
  } catch (error) {
    console.error("Registration failed", error);
    return NextResponse.json({ error: "Registration could not be completed. Check backend configuration." }, { status: 500 });
  }
}
