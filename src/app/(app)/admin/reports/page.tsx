import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { REPORT_REASONS, loadReports } from "@/lib/social/data";
import { timed } from "@/lib/query-stats";
import { resolve } from "../../social/actions";

export const metadata = { title: "Reports · Guildzy" };

export default function ReportsPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Reports</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Queue />
      </Suspense>
    </>
  );
}

async function Queue() {
  const viewer = await requireMember();
  // Checked on the server, from the account row.
  if (viewer.role !== "super_admin" && viewer.role !== "admin")
    redirect("/discover");
  const sql = getSql();
  const reports = sql ? await timed(() => loadReports(sql)) : [];
  if (reports.length === 0) {
    return (
      <p className="glass mt-5 p-6 text-muted">
        No reports. Nothing needs your attention.
      </p>
    );
  }
  return (
    <ul className="mt-5 flex flex-col gap-3">
      {reports.map((r) => (
        <li
          key={r.id}
          className={`glass p-5 ${r.status === "open" ? "" : "opacity-60"}`}
        >
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold">
              {REPORT_REASONS.find((x) => x.value === r.reason)?.label ??
                r.reason}
            </span>
            <span className="text-sm text-muted">
              <LocalTime iso={r.at} />
            </span>
            <span className="chip text-xs">
              {r.status === "open" ? "Open" : "Resolved"}
            </span>
          </p>
          <p className="mt-2 break-words">
            <span className="text-muted">Reported: </span>
            <Link
              href={`/u/${r.reportedHandle}`}
              className="underline underline-offset-4"
            >
              {r.reported}
            </Link>
            <span className="text-muted"> · by {r.reporter}</span>
          </p>
          {r.messageText ? (
            <blockquote className="mt-3 rounded-xl border border-slate-400/15 bg-slate-950/40 p-3 break-words whitespace-pre-line">
              {r.messageText}
            </blockquote>
          ) : null}
          {r.details ? (
            <p className="mt-3 break-words text-muted">{r.details}</p>
          ) : null}
          {r.status === "open" ? (
            <form action={resolve} className="mt-4">
              <input type="hidden" name="report_id" value={r.id} />
              <button type="submit" className="btn-secondary text-sm">
                Mark resolved
              </button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
