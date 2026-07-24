"use server";

import type { ActionResult } from "@/lib/actions/result";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cabinetDefaultMcpServers, type CachedMcpTool } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/permissions";
import { encrypt } from "@/lib/crypto";
import { assertSafeUrl, SsrfError } from "@/lib/net-guard";
import { recordAudit } from "@/lib/audit";
import { mcpListTools } from "@/lib/mcp/client";

const DEFAULTS_PATH = "/admin/defaults";
const TRANSPORTS = ["sse", "http"] as const;

const createMcpSchema = z.object({
  label: z.string().trim().min(1).max(80),
  transport: z.enum(TRANSPORTS),
  url: z.url(),
  headers: z.string().optional().or(z.literal("")),
});

function parseHeaders(
  raw: string | undefined | null
): Record<string, string> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") out[k] = v;
      }
      return out;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Ajoute un serveur MCP aux défauts du cabinet, puis le synchronise (best
 * effort) pour peupler le cache d'outils — exactement comme le flux
 * par-utilisateur (`settings/mcp/actions.ts`). Le cache est ensuite copié tel
 * quel dans chaque compte à la création.
 */
export async function createDefaultMcpServer(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const { userId: adminId } = await requireAdmin();

  const parsed = createMcpSchema.safeParse({
    label: formData.get("label"),
    transport: formData.get("transport"),
    url: formData.get("url"),
    headers: formData.get("headers") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Champs invalides." };

  try {
    assertSafeUrl(parsed.data.url);
  } catch (err) {
    if (err instanceof SsrfError) return { ok: false, error: err.message };
    throw err;
  }

  let headersCiphertext: string | null = null;
  let headersIv: string | null = null;
  let headersTag: string | null = null;
  const headers = parseHeaders(parsed.data.headers);
  if (parsed.data.headers && headers === null) {
    return { ok: false, error: "Les headers doivent être un JSON {clé: valeur}." };
  }
  if (headers) {
    const blob = encrypt(JSON.stringify(headers));
    headersCiphertext = blob.ciphertext;
    headersIv = blob.iv;
    headersTag = blob.tag;
  }

  let inserted: typeof cabinetDefaultMcpServers.$inferSelect;
  try {
    [inserted] = await db
      .insert(cabinetDefaultMcpServers)
      .values({
        label: parsed.data.label,
        transport: parsed.data.transport,
        url: parsed.data.url,
        headersCiphertext,
        headersIv,
        headersTag,
      })
      .returning();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur";
    if (msg.includes("cabinet_default_mcp_label_idx")) {
      return { ok: false, error: "Ce libellé est déjà utilisé." };
    }
    return { ok: false, error: "Impossible d'enregistrer le serveur MCP." };
  }

  // Sync best-effort — un échec est persisté mais n'invalide pas l'ajout.
  try {
    const tools: CachedMcpTool[] = await mcpListTools(inserted);
    await db
      .update(cabinetDefaultMcpServers)
      .set({ toolsJson: tools, lastSyncedAt: new Date(), lastSyncError: null })
      .where(eq(cabinetDefaultMcpServers.id, inserted.id));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur inconnue";
    await db
      .update(cabinetDefaultMcpServers)
      .set({ lastSyncedAt: new Date(), lastSyncError: msg.slice(0, 500) })
      .where(eq(cabinetDefaultMcpServers.id, inserted.id));
  }

  await recordAudit({
    userId: adminId,
    action: "cabinet.default.mcp.add",
    target: parsed.data.label,
  });
  revalidatePath(DEFAULTS_PATH);
  return { ok: true };
}

export async function deleteDefaultMcpServer(id: string): Promise<void> {
  const { userId: adminId } = await requireAdmin();
  const [target] = await db
    .select({ label: cabinetDefaultMcpServers.label })
    .from(cabinetDefaultMcpServers)
    .where(eq(cabinetDefaultMcpServers.id, id))
    .limit(1);
  await db
    .delete(cabinetDefaultMcpServers)
    .where(eq(cabinetDefaultMcpServers.id, id));
  if (target) {
    await recordAudit({
      userId: adminId,
      action: "cabinet.default.mcp.delete",
      target: target.label,
    });
  }
  revalidatePath(DEFAULTS_PATH);
}

/** Re-synchronise le cache d'outils d'un serveur MCP par défaut. */
export async function syncDefaultMcpServer(id: string): Promise<void> {
  await requireAdmin();
  const [server] = await db
    .select()
    .from(cabinetDefaultMcpServers)
    .where(eq(cabinetDefaultMcpServers.id, id))
    .limit(1);
  if (!server) return;
  try {
    const tools: CachedMcpTool[] = await mcpListTools(server);
    await db
      .update(cabinetDefaultMcpServers)
      .set({ toolsJson: tools, lastSyncedAt: new Date(), lastSyncError: null })
      .where(eq(cabinetDefaultMcpServers.id, id));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erreur inconnue";
    await db
      .update(cabinetDefaultMcpServers)
      .set({ lastSyncedAt: new Date(), lastSyncError: msg.slice(0, 500) })
      .where(eq(cabinetDefaultMcpServers.id, id));
  }
  revalidatePath(DEFAULTS_PATH);
}
