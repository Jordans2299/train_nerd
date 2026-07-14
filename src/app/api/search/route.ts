import { NextRequest, NextResponse } from "next/server";
import { searchItineraries } from "@/lib/search";

export function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const from = searchParams.get("from")?.toUpperCase() ?? "";
  const to = searchParams.get("to")?.toUpperCase() ?? "";
  const date = searchParams.get("date") ?? "";
  if (!/^[A-Z0-9]{3}$/.test(from) || !/^[A-Z0-9]{3}$/.test(to) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Expected from, to (station codes) and date (YYYY-MM-DD)" }, { status: 400 });
  }
  const itineraries = searchItineraries(from, to, date);
  return NextResponse.json({ itineraries });
}
