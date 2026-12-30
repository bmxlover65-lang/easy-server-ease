import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { gstinFromSetting, TAX_SETTINGS_KEY } from "@/lib/gst";

/** The owner's saved GST number, or "" when none is saved (bills then show no GST). */
export function useGstin(): string {
  const [gstin, setGstin] = useState("");
  useEffect(() => {
    supabase.from("site_settings").select("value").eq("key", TAX_SETTINGS_KEY).maybeSingle()
      .then(({ data }) => setGstin(gstinFromSetting(data?.value)));
  }, []);
  return gstin;
}
