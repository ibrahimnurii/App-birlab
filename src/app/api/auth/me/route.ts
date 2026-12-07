import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, businessId: true, business: { select: { id: true, name: true, phone: true, voen: true, industry: true, brandColor: true, program: true, launchApplication: true } } },
  });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
  return NextResponse.json({ user });
}
