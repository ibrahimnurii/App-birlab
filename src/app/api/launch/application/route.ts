import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
  const application = await prisma.launchApplication.findUnique({ where: { businessId: user.businessId } });
  return NextResponse.json({ application });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { businessId: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 401 });
    const body = await request.json();
    const appName = String(body.appName ?? "").trim();
    const appDescription = String(body.appDescription ?? "").trim();
    const appIconUrl = String(body.appIconUrl ?? "").trim();
    const storeListingText = String(body.storeListingText ?? "").trim();
    const privacyPolicyUrl = String(body.privacyPolicyUrl ?? "").trim();
    const requestedFeatures = Array.isArray(body.requestedFeatures)
      ? body.requestedFeatures.map((v: unknown) => String(v).trim()).filter(Boolean).slice(0, 30)
      : [];
    const validUrl = (value: string) => {
      try { const u = new URL(value); return u.protocol === "https:"; } catch { return false; }
    };
    if (!appName || appName.length > 191 || appDescription.length < 20 || !storeListingText || !validUrl(privacyPolicyUrl) || (appIconUrl && !validUrl(appIconUrl)) || requestedFeatures.length === 0) {
      return NextResponse.json({ error: "Please complete all required app materials. Privacy policy must be a valid HTTPS URL." }, { status: 400 });
    }
    const existing = await prisma.launchApplication.findUnique({ where: { businessId: user.businessId } });
    if (existing && ["PAID", "PUBLISHED", "READY_FOR_PAYMENT", "IN_PROGRESS"].includes(existing.status)) {
      return NextResponse.json({ error: "Your application is already in process. Contact support to update submitted materials." }, { status: 409 });
    }
    const now = new Date();
    const target = new Date(now);
    target.setDate(target.getDate() + 7);
    const application = await prisma.launchApplication.upsert({
      where: { businessId: user.businessId },
      create: { businessId: user.businessId, appName, appDescription, appIconUrl: appIconUrl || null, storeListingText, privacyPolicyUrl, requestedFeatures, status: "MATERIALS_SUBMITTED", materialsSubmittedAt: now, executionStartsAt: now, targetPublishAt: target, setupFee: 299, monthlyFee: 79, paymentStatus: "UNPAID" },
      update: { appName, appDescription, appIconUrl: appIconUrl || null, storeListingText, privacyPolicyUrl, requestedFeatures, status: "MATERIALS_SUBMITTED", materialsSubmittedAt: now, executionStartsAt: now, targetPublishAt: target, setupFee: 299, monthlyFee: 79, paymentStatus: "UNPAID" },
    });
    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    console.error("Launch application submission failed", error);
    return NextResponse.json({ error: "Application could not be submitted. Please check database configuration." }, { status: 500 });
  }
}
