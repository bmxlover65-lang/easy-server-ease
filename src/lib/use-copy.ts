import { useCallback, useState } from "react";
import { toast } from "sonner";

export type LastCopied = { label: string; value: string; at: Date } | null;

export function useCopy() {
  const [lastCopied, setLastCopied] = useState<LastCopied>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copy = useCallback(async (value: string, label = "Value") => {
    try {
      if (!navigator?.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setLastCopied({ label, value, at: new Date() });
      setCopiedKey(label);
      setTimeout(() => setCopiedKey((k) => (k === label ? null : k)), 1500);
      toast.success(`${label} copied`, {
        description: value.length > 42 ? value.slice(0, 42) + "…" : value,
      });
      return true;
    } catch (err: any) {
      toast.error("Copy failed", { description: err?.message ?? "Clipboard blocked by browser" });
      return false;
    }
  }, []);

  return { copy, lastCopied, copiedKey };
}
