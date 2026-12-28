import { NextRequest, NextResponse } from "next/server";
import { extractProfileInsightsFromResume } from "@/lib/matching";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let fileName = "resume.txt";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (file instanceof File) {
        fileName = file.name;
        const buffer = Buffer.from(await file.arrayBuffer());
        // Extract printable text for .txt/.md or simple text streams inside PDF exports
        rawText = buffer.toString("utf8").replace(/[^\x20-\x7E\n\r\t]/g, " ");
      }
    } else {
      const body = await req.json();
      rawText = String(body.text || "");
      fileName = String(body.fileName || "pasted-resume.txt");
    }

    if (!rawText.trim()) {
      return NextResponse.json({ error: "No readable text found in resume." }, { status: 400 });
    }

    const insights = extractProfileInsightsFromResume(rawText);
    return NextResponse.json({
      fileName,
      ...insights,
      resumeText: rawText.slice(0, 8000),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse resume" },
      { status: 500 }
    );
  }
}
