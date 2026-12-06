"use client";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import type { State } from "./model";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DESK = process.env.NEXT_PUBLIC_DESK_ID || "main";

/** Null when no Supabase project is configured: the app then runs on browser storage. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export type Saved = { ok: true; version: number } | { ok: false; state: State | null; version: number };

/** A shared desk on the server. Saves are version-checked so two people never overwrite each other. */
export interface Remote {
  user: string;
  load(): Promise<{ state: State | null; version: number }>;
  save(state: State, base: number): Promise<Saved>;
  subscribe(cb: (state: State, version: number) => void): () => void;
  photo(dataUrl: string): Promise<string>;
}

export function remoteFor(session: Session): Remote {
  const sb = supabase!;
  const load = async () => {
    const { data, error } = await sb.from("desks").select("state, version").eq("id", DESK).maybeSingle();
    if (error) throw error;
    return { state: (data?.state as State | undefined) ?? null, version: (data?.version as number | undefined) ?? 0 };
  };
  return {
    user: session.user.email ?? "staff",
    load,
    async save(state, base) {
      const { data, error } = await sb.rpc("save_desk", { p_id: DESK, p_state: state, p_base: base });
      if (error) throw error;
      if (typeof data === "number") return { ok: true, version: data };
      return { ok: false, ...(await load()) };
    },
    subscribe(cb) {
      const ch = sb
        .channel(`desk-${DESK}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "desks", filter: `id=eq.${DESK}` }, (msg) => {
          const row = msg.new as { state?: State; version?: number };
          if (row?.state && row.version) cb(row.state, row.version);
        })
        .subscribe();
      return () => { sb.removeChannel(ch); };
    },
    async photo(dataUrl) {
      const blob = await (await fetch(dataUrl)).blob();
      const path = `${DESK}/${crypto.randomUUID()}.jpg`;
      const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      return `sb:${path}`;
    },
  };
}

/** Photos in the private bucket are stored as "sb:<path>" and shown through short-lived signed URLs. */
export async function signedPhoto(ref: string): Promise<string> {
  if (!ref.startsWith("sb:") || !supabase) return ref;
  const { data, error } = await supabase.storage.from("photos").createSignedUrl(ref.slice(3), 3600);
  if (error) throw error;
  return data.signedUrl;
}
