import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  const hasAuthSecret = Boolean(process.env.AUTH_SECRET);

  if (!hasDatabaseUrl) {
    return NextResponse.json(
      { ok: false, hasDatabaseUrl, hasAuthSecret, error: "DATABASE_URL is not set" },
      { status: 500 }
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    const userCount = await prisma.user.count();
    return NextResponse.json({
      ok: true,
      hasDatabaseUrl,
      hasAuthSecret,
      dbConnected: true,
      userCount,
    });
  } catch (error) {
    const errObj = error as { code?: string; name?: string };
    return NextResponse.json(
      {
        ok: false,
        hasDatabaseUrl,
        hasAuthSecret,
        dbConnected: false,
        errorCode: errObj?.code ?? null,
        errorName: errObj?.name ?? "Error",
      },
      { status: 500 }
    );
  }
}
