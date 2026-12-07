import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { business: { select: { industry: true, brandColor: true, program: { select: { id: true, name: true, type: true } }, rewards: { where: { active: true }, select: { id: true } } } } },
    });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
    const business = user.business;
    const tasks = [
      { id: "industry", title: "Choose business industry", complete: Boolean(business.industry && business.industry !== "Retail"), href: "/onboarding" },
      { id: "branding", title: "Customize brand identity", complete: Boolean(business.brandColor && business.brandColor !== "#b4f35a"), href: "/storefront" },
      { id: "program", title: "Configure loyalty program", complete: Boolean(business.program), href: "/rewards" },
      { id: "reward", title: "Create first active reward", complete: business.rewards.length > 0, href: "/rewards" },
    ];
    return NextResponse.json({ tasks, completed: tasks.filter((task) => task.complete).length, total: tasks.length, ready: tasks.every((task) => task.complete) });
  } catch (error) {
    console.error("Workspace setup status failed", error);
    return NextResponse.json({ error: "Workspace setup status could not be loaded." }, { status: 500 });
  }
}