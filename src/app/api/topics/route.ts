import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { serializeTopic } from "@/lib/topics/serialize-topic";

export async function GET() {
  try {
    // Newest first so a freshly uploaded PDF topic appears at the top.
    const rows = await prisma.topic.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ topics: rows.map(serializeTopic) });
  } catch (error) {
    return handleApiError(error);
  }
}

