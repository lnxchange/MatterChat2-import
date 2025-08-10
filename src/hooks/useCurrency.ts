import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface UseCurrencyReturn {
  code: string;
  loading: boolean;
  updateCurrency: (newCode: string) => Promise<{ success: boolean; error?: string }>;
}

export function useCurrency(): UseCurrencyReturn {
  const { user } = useAuth();
  const [code, setCode] = useState<string>("AUD");
  const [loading, setLoading] = useState<boolean>(true);

  const fetchCurrency = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "default_currency")
        .single();

      if (error) {
        // Silent fallback to AUD
        setCode("AUD");
      } else {
        const c = (data?.value as any)?.code || "AUD";
        setCode(c);
      }
    } catch (e) {
      setCode("AUD");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchCurrency();
  }, [user, fetchCurrency]);

  const updateCurrency = async (newCode: string) => {
    try {
      const { error } = await supabase
        .from("app_settings")
        .upsert({ key: "default_currency", value: { code: newCode } }, { onConflict: "key" });

      if (error) {
        return { success: false, error: error.message };
      }

      setCode(newCode);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || "Unknown error" };
    }
  };

  return { code, loading, updateCurrency };
}
