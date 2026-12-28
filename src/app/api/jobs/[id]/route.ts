import { NextRequest, NextResponse } from "next/server";
import { enrichCompanyAndSalaryWithAI } from "@/lib/intel";
import { getJobById, upsertJobs } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const job = await getJobById(id);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json({ job });
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const job = await getJobById(id);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const enriched = await enrichCompanyAndSalaryWithAI(
    job.company,
    job.title,
    job.location,
    job.description
  );

  if (!enriched.intelPatch && !enriched.salaryPatch) {
    return NextResponse.json({
      job,
      message: "Set GEMINI_API_KEY in Vercel environment variables to enable live AI enrichment.",
    });
  }

  const updated = {
    ...job,
    companyIntel: {
      ...job.companyIntel,
      ...enriched.intelPatch,
      updatedAt: new Date().toISOString(),
    },
    salary: enriched.salaryPatch && job.salary.isEstimated
      ? { ...job.salary, ...enriched.salaryPatch }
      : job.salary,
  };

  await upsertJobs([updated]);
  return NextResponse.json({ job: updated, message: "Company intel & salary updated via Gemini AI." });
}
