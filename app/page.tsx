"use client";

import { useMemo, useState } from "react";

type Company = {
  companyName: string;
  location: string;
  patrolResponse: string;
  verifiability: string;
  smbFit: string;
  score: number;
  website: string;
  notes: string;
};

type SortKey = keyof Company;
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "companyName", label: "Company Name" },
  { key: "location", label: "Location" },
  { key: "patrolResponse", label: "Patrol/Response" },
  { key: "verifiability", label: "Verifiability" },
  { key: "smbFit", label: "SMB Fit" },
  { key: "score", label: "Score" },
  { key: "website", label: "Website" },
  { key: "notes", label: "Notes" },
];

function scoreColor(score: number): string {
  if (score >= 8) return "bg-green-500/20 text-green-300 ring-1 ring-green-500/40";
  if (score >= 5) return "bg-yellow-500/20 text-yellow-200 ring-1 ring-yellow-500/40";
  return "bg-red-500/20 text-red-300 ring-1 ring-red-500/40";
}

function toMarkdown(rows: Company[]): string {
  const header =
    "| Company Name | Location | Patrol/Response | Verifiability | SMB Fit | Score | Website | Notes |";
  const sep = "| --- | --- | --- | --- | --- | --- | --- | --- |";
  const esc = (s: string) => (s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const body = rows
    .map(
      (c) =>
        `| ${esc(c.companyName)} | ${esc(c.location)} | ${esc(c.patrolResponse)} | ${esc(
          c.verifiability,
        )} | ${esc(c.smbFit)} | ${c.score} | ${esc(c.website)} | ${esc(c.notes)} |`,
    )
    .join("\n");
  return [header, sep, body].join("\n");
}

export default function Home() {
  const [target, setTarget] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [searchedFor, setSearchedFor] = useState("");

  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [minScore, setMinScore] = useState(1);
  const [copied, setCopied] = useState(false);

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!target.trim() || loading) return;

    setLoading(true);
    setError("");
    setCompanies(null);
    setCopied(false);
    setStatus(
      `Searching the web for security companies in "${target.trim()}"… this can take up to a minute or two.`,
    );

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: target.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Search failed. Please try again.");
      } else {
        setCompanies(Array.isArray(data.companies) ? data.companies : []);
        setSearchedFor(data.target || target.trim());
        setMinScore(1);
      }
    } catch {
      setError("Network error — could not reach the server. Please try again.");
    } finally {
      setLoading(false);
      setStatus("");
    }
  }

  const visible = useMemo(() => {
    if (!companies) return [];
    const filtered = companies.filter((c) => (c.score ?? 0) >= minScore);
    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp: number;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else cmp = String(av ?? "").localeCompare(String(bv ?? ""));
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [companies, minScore, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "score" ? "desc" : "asc");
    }
  }

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(toMarkdown(visible));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          AURA SOS Supplier Scout
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-400">
          Enter a city or region. We&apos;ll find local private security companies and
          rank them as potential AURA SOS supplier partners.
        </p>
      </header>

      <form onSubmit={runSearch} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="e.g. Metro Detroit, MI (Wayne, Oakland, Macomb counties)"
          disabled={loading}
          className="flex-1 rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-base text-white placeholder:text-gray-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !target.trim()}
          className="rounded-lg bg-blue-600 px-6 py-3 text-base font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {loading && (
        <div className="mt-6 flex items-center gap-3 rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-200">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-300 border-t-transparent" />
          {status}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {companies && !loading && (
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-gray-400">
              Showing <span className="font-semibold text-white">{visible.length}</span>{" "}
              of {companies.length} companies for{" "}
              <span className="font-semibold text-white">{searchedFor}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-300">
                Min score:{" "}
                <span className="w-6 text-center font-semibold text-white">{minScore}</span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={minScore}
                  onChange={(e) => setMinScore(Number(e.target.value))}
                  className="accent-blue-500"
                />
              </label>
              <button
                onClick={copyMarkdown}
                disabled={visible.length === 0}
                className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
              >
                {copied ? "Copied!" : "Copy as Markdown"}
              </button>
            </div>
          </div>

          {companies.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-8 text-center text-gray-400">
              No companies found for this area. Try a broader region.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-white/10">
              <table className="min-w-full divide-y divide-white/10 text-sm">
                <thead className="bg-white/5">
                  <tr>
                    {COLUMNS.map((col) => (
                      <th
                        key={col.key}
                        onClick={() => toggleSort(col.key)}
                        className="cursor-pointer select-none whitespace-nowrap px-3 py-3 text-left font-semibold text-gray-300 hover:text-white"
                      >
                        {col.label}
                        {sortKey === col.key && (
                          <span className="ml-1 text-blue-400">
                            {sortDir === "asc" ? "▲" : "▼"}
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {visible.map((c, i) => (
                    <tr key={`${c.companyName}-${i}`} className="align-top hover:bg-white/5">
                      <td className="px-3 py-3 font-medium text-white">{c.companyName}</td>
                      <td className="px-3 py-3 text-gray-300">{c.location}</td>
                      <td className="px-3 py-3 text-gray-300">{c.patrolResponse}</td>
                      <td className="px-3 py-3 text-gray-300">{c.verifiability}</td>
                      <td className="px-3 py-3 text-gray-300">{c.smbFit}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${scoreColor(
                            c.score,
                          )}`}
                        >
                          {c.score}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {c.website ? (
                          <a
                            href={
                              c.website.startsWith("http")
                                ? c.website
                                : `https://${c.website}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 underline hover:text-blue-300"
                          >
                            Visit
                          </a>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-gray-400">{c.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
