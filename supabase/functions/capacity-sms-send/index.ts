import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://xvhaehhwlahpohirsgfx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh2aGFlaGh3bGFocG9oaXJzZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTE4Njc0NjIsImV4cCI6MjA2NzQ0MzQ2Mn0.fwT8YuFN__O8FVznuBEI1B_8ZUk4gljdYYVQo-34q7c";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SendRequestBody {
  limit?: number;
  days_between_messages?: number;
  dry_run?: boolean;
  message_template?: string; // supports {first_name}
}

interface Preview {
  member_id: string;
  phone: string;
  message: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const body = (await req.json().catch(() => ({}))) as SendRequestBody;
    const limit = Math.max(1, Math.min(body.limit ?? 100, 1000));
    const daysBetween = Math.max(1, body.days_between_messages ?? 7);
    const dryRun = body.dry_run !== false; // default true
    const template =
      body.message_template ??
      "Hi {first_name}, quick weekly capacity check for Lex Nova Guild: reply 1-5 (1=Available now, 5=Fully booked).";

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    // Require admin or moderator
    const { data: role, error: roleErr } = await supabase.rpc("get_current_user_role");
    if (roleErr) {
      console.error("role error", roleErr);
      return new Response(JSON.stringify({ error: roleErr.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    if (!role || (role !== "admin" && role !== "moderator")) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const lastDate = new Date(Date.now() - daysBetween * 24 * 60 * 60 * 1000).toISOString();

    const { data: members, error } = await supabase
      .from("profiles")
      .select("id, first_name, capacity_sms_phone, current_capacity, capacity_last_sms_sent, capacity_sms_opt_in")
      .eq("capacity_sms_opt_in", true)
      .not("capacity_sms_phone", "is", null)
      .or(`capacity_last_sms_sent.is.null,capacity_last_sms_sent.lt.${lastDate}`)
      .order("capacity_last_updated", { ascending: true, nullsFirst: true })
      .limit(limit);

    if (error) {
      console.error("query error", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const nowIso = new Date().toISOString();

    let queued = 0;
    const previews: Preview[] = [];

    for (const m of members ?? []) {
      const msg = template.replace("{first_name}", m.first_name ?? "there");
      if (dryRun) {
        previews.push({ member_id: m.id, phone: m.capacity_sms_phone, message: msg });
        continue;
      }
      const { error: insErr } = await supabase.from("capacity_sms_log").insert({
        member_id: m.id,
        phone: m.capacity_sms_phone,
        message: msg,
        sent_at: nowIso,
        status: "queued",
      });
      if (insErr) {
        console.error("log insert error", insErr);
        continue;
      }
      // Mark last sent via RPC (SECURITY DEFINER)
      const { error: rpcErr } = await supabase.rpc("mark_capacity_sms_sent", {
        p_member_id: m.id,
        p_sent_at: nowIso,
      });
      if (rpcErr) console.error("mark sent error", rpcErr);
      queued++;
    }

    return new Response(
      JSON.stringify({
        targeted: members?.length ?? 0,
        queued,
        dry_run: dryRun,
        previews: dryRun ? previews : undefined,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Unknown error";
    console.error("capacity-sms-send error", e);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
