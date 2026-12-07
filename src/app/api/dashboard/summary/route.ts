import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
    const [customers, points, campaigns] = await Promise.all([
      prisma.customer.count({ where: { businessId: user.businessId } }),
      prisma.customer.aggregate({ where: { businessId: user.businessId }, _sum: { pointsBalance: true } }),
      prisma.campaign.count({ where: { businessId: user.businessId, status: "ACTIVE" } }),
    ]);
    return NextResponse.json({ customers, pointsInCirculation: points._sum.pointsBalance ?? 0, activeCampaigns: campaigns });
  } catch (error) {
    console.error("Dashboard summary failed", error);
    return NextResponse.json({ error: "Dashboard data could not be loaded." }, { status: 500 });
  }
}
