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
  const campaigns = await prisma.campaign.findMany({
    where: { businessId: user.businessId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ campaigns });
}

export async function POST(request: Request) {
  const user = await businessForUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    if (name.length < 2 || name.length > 191) {
      return NextResponse.json({ error: "Campaign name must be between 2 and 191 characters." }, { status: 400 });
    }
    const campaign = await prisma.campaign.create({
      data: { businessId: user.businessId, name, status: "DRAFT" },
    });
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    console.error("Campaign create failed", error);
    return NextResponse.json({ error: "Campaign could not be saved." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await businessForUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  try {
    const body = await request.json();
    const id = String(body.id ?? "");
    const status = String(body.status ?? "");
    if (!id || !["DRAFT", "ACTIVE", "PAUSED"].includes(status)) {
      return NextResponse.json({ error: "A campaign id and valid status are required." }, { status: 400 });
    }
    const existing = await prisma.campaign.findFirst({ where: { id, businessId: user.businessId } });
    if (!existing) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
    const campaign = await prisma.campaign.update({ where: { id }, data: { status } });
    return NextResponse.json({ campaign });
  } catch (error) {
    console.error("Campaign update failed", error);
    return NextResponse.json({ error: "Campaign could not be updated." }, { status: 500 });
  }
}