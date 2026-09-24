"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

const OYSTER_FIELDS = [
  { id: "symbol", label: "Symbol", required: true },
  { id: "direction", label: "Direction", required: true },
  { id: "entry_price", label: "Entry price", required: true },
  { id: "exit_price", label: "Exit price", required: true },
  { id: "timestamp", label: "Timestamp", required: true },
  { id: "result", label: "Result (win/loss/break-even)", required: false },
  { id: "notes", label: "Notes", required: false },
  { id: "setup", label: "Setup", required: false },
  { id: "account_type", label: "Account type", required: false },
] as const;

function parseCsvHeaders(csvText: string): string[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length === 0) return [];
  const first = lines[0];
  return first.split(",").map((s) => s.replace(/^"|"$/g, "").trim());
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
};

export function ImportTradesModal({ open, onOpenChange, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [map, setMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setFile(f ?? null);
    setResult(null);
    setError(null);
    if (!f) {
      setHeaders([]);
      setMap({});
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = (reader.result as string) || "";
      const h = parseCsvHeaders(text);
      setHeaders(h);
      setMap({});
    };
    reader.readAsText(f, "UTF-8");
  }, []);

  const handleImport = async () => {
    if (!file) return;
    const requiredIds = OYSTER_FIELDS.filter((f) => f.required).map((f) => f.id);
    for (const id of requiredIds) {
      if (!map[id]?.trim()) {
        setError(`Please map required field: ${OYSTER_FIELDS.find((f) => f.id === id)?.label ?? id}`);
        return;
      }
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("column_map", JSON.stringify(map));
      const res = await fetch(`${API_BASE}/trades/import`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.detail ?? "Import failed.");
        return;
      }
      const data = (await res.json()) as { imported: number; skipped: number; errors: string[] };
      setResult(data);
      if (data.imported > 0) onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      setFile(null);
      setHeaders([]);
      setMap({});
      setResult(null);
      setError(null);
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import trades from CSV</DialogTitle>
          <p className="text-sm text-muted-foreground font-normal">
            Upload a broker CSV and map columns to Oyster fields. Required: symbol, direction, entry_price, exit_price, timestamp.
          </p>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>CSV file</Label>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="mt-1 block w-full text-sm text-muted-foreground file:mr-4 file:rounded-md file:border file:border-input file:bg-transparent file:px-4 file:py-2 file:text-sm file:font-medium"
            />
          </div>
          {headers.length > 0 && (
            <div className="space-y-2">
              <Label>Map columns</Label>
              <div className="grid gap-2 rounded-md border p-3">
                {OYSTER_FIELDS.map(({ id, label, required }) => (
                  <div key={id} className="flex items-center gap-2">
                    <span className="w-32 text-sm">
                      {label}
                      {required && <span className="text-destructive"> *</span>}
                    </span>
                    <Select
                      value={map[id] ?? ""}
                      onChange={(e) => setMap((prev) => ({ ...prev, [id]: e.target.value }))}
                      className="flex-1"
                      aria-label={`Map ${label}`}
                    >
                      <option value="">— Ignore —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </div>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {result && (
            <Alert>
              <AlertDescription>
                <strong>Imported:</strong> {result.imported} · <strong>Skipped:</strong> {result.skipped}
                {result.errors.length > 0 && (
                  <ul className="mt-2 list-inside list-disc text-xs">
                    {result.errors.slice(0, 10).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {result.errors.length > 10 && (
                      <li>… and {result.errors.length - 10} more</li>
                    )}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleClose(false)}>
            Close
          </Button>
          <Button
            type="button"
            onClick={handleImport}
            disabled={!file || headers.length === 0 || loading}
          >
            {loading ? "Importing…" : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
