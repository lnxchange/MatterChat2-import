import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://xvhaehhwlahpohirsgfx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh2aGFlaGh3bGFocG9oaXJzZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTE4Njc0NjIsImV4cCI6MjA2NzQ0MzQ2Mn0.fwT8YuFN__O8FVznuBEI1B_8ZUk4gljdYYVQo-34q7c";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WebhookPayload {
  member_id?: string;
  phone?: string;
  capacity?: number; // 1..5
  message?: string;  // raw inbound text
  timestamp?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  try {
    const payload = (await req.json()) as WebhookPayload;

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    const result = await supabase.rpc("record_capacity_webhook", {
      p_member_id: payload.member_id ?? null,
      p_phone: payload.phone ?? null,
      p_capacity: payload.capacity ?? null,
      p_message: payload.message ?? null,
      p_received_at: payload.timestamp ?? null,
    });

    if (result.error) {
      console.error("record_capacity_webhook error", result.error);
      return new Response(JSON.stringify({ ok: false, error: result.error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    return new Response(JSON.stringify({ ok: result.data === true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Unknown error";
    console.error("webhook error", e);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
