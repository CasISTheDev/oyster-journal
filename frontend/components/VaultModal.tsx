"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Mode = "export" | "import" | null;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportSuccess?: () => void;
};

export function VaultModal({ open, onOpenChange, onImportSuccess }: Props) {
  const [mode, setMode] = useState<Mode>(null);
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleClose = (o: boolean) => {
    if (!o) {
      setMode(null);
      setPassword("");
      setFile(null);
      setError(null);
      setSuccess(null);
    }
    onOpenChange(o);
  };

  async function handleExport() {
    if (!password.trim() || password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`${API_BASE}/vault/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: password.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.detail ?? "Export failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? "oyster-export.oyster";
      a.click();
      URL.revokeObjectURL(url);
      setSuccess("Vault exported. Save the file somewhere safe.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!password.trim()) {
      setError("Enter the vault password.");
      return;
    }
    if (!file) {
      setError("Choose a .oyster file.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("password", password.trim());
      const res = await fetch(`${API_BASE}/vault/import`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.detail ?? "Import failed.");
        return;
      }
      const data = (await res.json()) as { message?: string };
      setSuccess(data?.message ?? "Vault imported. Restart the app to use the new data.");
      onImportSuccess?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Encrypted vault</DialogTitle>
          <p className="text-sm text-muted-foreground font-normal">
            Export or import your journal as an AES-256 encrypted .oyster file (DB + screenshots).
          </p>
        </DialogHeader>
        {mode === null ? (
          <div className="flex flex-col gap-2">
            <Button variant="outline" onClick={() => setMode("export")}>
              Export vault
            </Button>
            <Button variant="outline" onClick={() => setMode("import")}>
              Import vault
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {mode === "import" && (
              <div>
                <Label>.oyster file</Label>
                <input
                  type="file"
                  accept=".oyster"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="mt-1 block w-full text-sm text-muted-foreground file:mr-4 file:rounded-md file:border file:border-input file:bg-transparent file:px-4 file:py-2 file:text-sm file:font-medium"
                />
              </div>
            )}
            <div>
              <Label>Password</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mt-1"
              />
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert>
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}
          </div>
        )}
        <DialogFooter>
          {mode !== null ? (
            <>
              <Button type="button" variant="outline" onClick={() => setMode(null)}>
                Back
              </Button>
              <Button
                type="button"
                onClick={mode === "export" ? handleExport : handleImport}
                disabled={loading}
              >
                {loading ? "Please wait…" : mode === "export" ? "Export" : "Import"}
              </Button>
            </>
          ) : (
            <Button type="button" variant="outline" onClick={() => handleClose(false)}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
