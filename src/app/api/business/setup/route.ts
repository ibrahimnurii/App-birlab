import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const programTypes = {
  "Points & cashback": "POINTS_CASHBACK",
  "Stamp card": "STAMP_CARD",
  "Tiered membership": "TIERED_MEMBERSHIP",
} as const;

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  try {
    const body = await request.json();
    const industry = String(body.industry ?? "").trim();
    const brandColor = String(body.brandColor ?? "");
    const programName = String(body.program ?? "Points & cashback");
    const programType = programTypes[programName as keyof typeof programTypes];
    if (!industry || !/^#[0-9a-fA-F]{6}$/.test(brandColor) || !programType) {
      return NextResponse.json({ error: "Invalid workspace setup details." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });

    const [business, program] = await prisma.$transaction([
      prisma.business.update({ where: { id: user.businessId }, data: { industry, brandColor } }),
      prisma.loyaltyProgram.upsert({
        where: { businessId: user.businessId },
        create: { businessId: user.businessId, type: programType, name: programName },
        update: { type: programType, name: programName },
      }),
    ]);
    return NextResponse.json({ business: { id: business.id, name: business.name, industry: business.industry, brandColor: business.brandColor }, program });
  } catch (error) {
    console.error("Workspace setup failed", error);
    return NextResponse.json({ error: "Workspace setup could not be saved." }, { status: 500 });
  }
}
