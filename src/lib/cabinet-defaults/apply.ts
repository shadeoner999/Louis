import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  cabinetDefaultProviderKeys,
  cabinetDefaultModels,
  cabinetDefaultOcr,
  cabinetDefaultMcpServers,
  cabinetDefaultConnectorKeys,
  cabinetDefaultSkills,
  providerKeys,
  modelSettings,
  ocrSettings,
  mcpServers,
  connectorKeys,
  skills,
} from "@/db/schema";
import { seedPresetsForUser } from "@/lib/orchestrator";

export type ApplyDefaultsSummary = {
  providerKeys: number;
  models: number;
  ocr: boolean;
  mcpServers: number;
  connectorKeys: number;
  skills: number;
  defaultChatModel: boolean;
};

/**
 * Applique la configuration de base du cabinet (cf.
 * `db/schema/cabinet-defaults.ts`) au compte `userId`. Idempotent : ne crée
 * que ce qui manque (conflit ignoré sur les index uniques par-utilisateur),
 * donc réutilisable aussi bien à la création d'un compte qu'en « push » vers
 * un compte existant, sans écraser les personnalisations de l'utilisateur.
 *
 * Copie effectuée (modèle : COPIE, pas de config partagée vivante) :
 *  - `cabinet_default_provider_keys` → `provider_keys` (ciphertext copié tel
 *    quel : même clé maître globale, cf. `crypto.ts`) ;
 *  - `cabinet_default_models`        → `model_settings` (enabled=true) ;
 *  - `cabinet_default_ocr`           → `ocr_settings` (le mode `vision`
 *    référence un TYPE de provider, résolu ici vers la clé fraîchement copiée).
 *
 * Enfin, on sème les pipelines préfabriqués (`seedPresetsForUser`, déjà
 * idempotent) pour que le seat soit fonctionnel dès la première connexion :
 * comme la clé par défaut vient d'être copiée, les agents de pipeline sont
 * alloués dessus.
 */
export async function applyCabinetDefaults(
  userId: string
): Promise<ApplyDefaultsSummary> {
  const summary: ApplyDefaultsSummary = {
    providerKeys: 0,
    models: 0,
    ocr: false,
    mcpServers: 0,
    connectorKeys: 0,
    skills: 0,
    defaultChatModel: false,
  };

  // 1. Clés provider ------------------------------------------------------
  const defaultKeys = await db.select().from(cabinetDefaultProviderKeys);
  for (const k of defaultKeys) {
    const inserted = await db
      .insert(providerKeys)
      .values({
        userId,
        type: k.type,
        label: k.label,
        apiKeyCiphertext: k.apiKeyCiphertext,
        apiKeyIv: k.apiKeyIv,
        apiKeyTag: k.apiKeyTag,
        baseUrl: k.baseUrl,
        isActive: true,
        isDefault: k.isDefault,
      })
      // (userId, label) est unique → une seconde application n'écrase rien.
      .onConflictDoNothing({
        target: [providerKeys.userId, providerKeys.label],
      })
      .returning({ id: providerKeys.id });
    if (inserted.length > 0) summary.providerKeys += 1;
  }

  // 2. Modèles activés ----------------------------------------------------
  const defaultModels = await db.select().from(cabinetDefaultModels);
  for (const m of defaultModels) {
    const inserted = await db
      .insert(modelSettings)
      .values({
        userId,
        providerType: m.providerType,
        modelId: m.modelId,
        label: m.label,
        hint: m.hint,
        enabled: true,
      })
      .onConflictDoNothing({
        target: [
          modelSettings.userId,
          modelSettings.providerType,
          modelSettings.modelId,
        ],
      })
      .returning({ id: modelSettings.id });
    if (inserted.length > 0) summary.models += 1;
  }

  // 3. OCR ----------------------------------------------------------------
  const [defaultOcr] = await db
    .select()
    .from(cabinetDefaultOcr)
    .where(eq(cabinetDefaultOcr.id, 1))
    .limit(1);
  // On ne pose une préférence OCR que si l'admin a défini autre chose que le
  // mode `auto` (absence de ligne ocr_settings = auto, comportement natif).
  // On n'écrase jamais une préférence OCR déjà posée par l'utilisateur.
  if (defaultOcr && defaultOcr.mode !== "auto") {
    const [existing] = await db
      .select({ userId: ocrSettings.userId })
      .from(ocrSettings)
      .where(eq(ocrSettings.userId, userId))
      .limit(1);
    if (!existing) {
      let providerKeyId: string | null = null;
      // Mode vision : résoudre la clé copiée du type demandé (défaut d'abord).
      if (defaultOcr.mode === "vision" && defaultOcr.providerType) {
        const keys = await db
          .select({ id: providerKeys.id, isDefault: providerKeys.isDefault })
          .from(providerKeys)
          .where(
            and(
              eq(providerKeys.userId, userId),
              eq(
                providerKeys.type,
                defaultOcr.providerType as (typeof providerKeys.type.enumValues)[number]
              ),
              eq(providerKeys.isActive, true)
            )
          );
        const chosen = keys.find((k) => k.isDefault) ?? keys[0];
        providerKeyId = chosen?.id ?? null;
      }
      // Vision sans clé résolvable → on retombe sur `auto` (pas de blocage).
      const mode =
        defaultOcr.mode === "vision" && !providerKeyId
          ? "auto"
          : defaultOcr.mode;
      if (mode !== "auto") {
        await db.insert(ocrSettings).values({
          userId,
          mode,
          providerKeyId,
          modelId: mode === "vision" ? defaultOcr.modelId : null,
        });
        summary.ocr = true;
      }
    }
  }

  // 4. Serveurs MCP -------------------------------------------------------
  // Copie config + cache d'outils (toolsJson) tel quel : l'URL/headers sont
  // partagés (MCP du cabinet), le cache reste valide. Chaque compte pourra
  // re-synchroniser depuis /settings/mcp.
  const defaultMcp = await db.select().from(cabinetDefaultMcpServers);
  for (const s of defaultMcp) {
    const inserted = await db
      .insert(mcpServers)
      .values({
        userId,
        label: s.label,
        transport: s.transport,
        url: s.url,
        headersCiphertext: s.headersCiphertext,
        headersIv: s.headersIv,
        headersTag: s.headersTag,
        toolsJson: s.toolsJson,
        lastSyncedAt: s.lastSyncedAt,
        lastSyncError: s.lastSyncError,
        isActive: s.isActive,
      })
      .onConflictDoNothing({
        target: [mcpServers.userId, mcpServers.label],
      })
      .returning({ id: mcpServers.id });
    if (inserted.length > 0) summary.mcpServers += 1;
  }

  // 5. Connecteurs (Légifrance/Piste, Pappers) ----------------------------
  const defaultConnectors = await db
    .select()
    .from(cabinetDefaultConnectorKeys);
  for (const c of defaultConnectors) {
    const inserted = await db
      .insert(connectorKeys)
      .values({
        userId,
        type: c.type,
        label: c.label,
        credentialsCiphertext: c.credentialsCiphertext,
        credentialsIv: c.credentialsIv,
        credentialsTag: c.credentialsTag,
        isActive: c.isActive,
      })
      .onConflictDoNothing({
        target: [connectorKeys.userId, connectorKeys.label],
      })
      .returning({ id: connectorKeys.id });
    if (inserted.length > 0) summary.connectorKeys += 1;
  }

  // 6. Skills -------------------------------------------------------------
  // Copiées avec isPreset=true (badge informatif) ; l'utilisateur reste libre
  // de les désactiver, éditer ou supprimer.
  const defaultSkills = await db.select().from(cabinetDefaultSkills);
  for (const sk of defaultSkills) {
    const inserted = await db
      .insert(skills)
      .values({
        userId,
        slug: sk.slug,
        name: sk.name,
        description: sk.description,
        triggerHint: sk.triggerHint,
        systemPrompt: sk.systemPrompt,
        enabled: sk.enabled,
        isPreset: true,
      })
      .onConflictDoNothing({
        target: [skills.userId, skills.slug],
      })
      .returning({ id: skills.id });
    if (inserted.length > 0) summary.skills += 1;
  }

  // 7. Modèle de chat par défaut ------------------------------------------
  // Traité à part (et non dans l'insert des modèles) pour rester idempotent
  // sans risquer de violer l'index partiel « un seul défaut par user » : on
  // ne pose le flag que si l'utilisateur n'a pas déjà un défaut, et que le
  // modèle cabinet est bien présent+activé chez lui.
  const [defaultChat] = await db
    .select({
      providerType: cabinetDefaultModels.providerType,
      modelId: cabinetDefaultModels.modelId,
    })
    .from(cabinetDefaultModels)
    .where(eq(cabinetDefaultModels.isDefaultChat, true))
    .limit(1);
  if (defaultChat) {
    const [existingDefault] = await db
      .select({ id: modelSettings.id })
      .from(modelSettings)
      .where(
        and(
          eq(modelSettings.userId, userId),
          eq(modelSettings.isDefaultChat, true)
        )
      )
      .limit(1);
    if (!existingDefault) {
      const updated = await db
        .update(modelSettings)
        .set({ isDefaultChat: true, updatedAt: new Date() })
        .where(
          and(
            eq(modelSettings.userId, userId),
            eq(modelSettings.providerType, defaultChat.providerType),
            eq(modelSettings.modelId, defaultChat.modelId),
            eq(modelSettings.enabled, true)
          )
        )
        .returning({ id: modelSettings.id });
      if (updated.length > 0) summary.defaultChatModel = true;
    }
  }

  // 8. Pipelines préfabriqués (idempotent) --------------------------------
  await seedPresetsForUser(userId);

  return summary;
}
