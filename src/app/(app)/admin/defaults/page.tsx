import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import {
  cabinetDefaultProviderKeys,
  cabinetDefaultModels,
  cabinetDefaultOcr,
  cabinetDefaultMcpServers,
  cabinetDefaultConnectorKeys,
  cabinetDefaultSkills,
  users,
} from "@/db/schema";
import type { ProviderType } from "@/lib/providers/catalog";
import { requireAdmin } from "@/lib/auth/permissions";
import { DefaultKeysSection } from "./default-keys-section";
import { DefaultModelsSection } from "./default-models-section";
import { DefaultChatModelSection } from "./default-chat-model-section";
import { DefaultOcrSection } from "./default-ocr-section";
import { DefaultMcpSection } from "./default-mcp-section";
import { DefaultConnectorsSection } from "./default-connectors-section";
import { DefaultSkillsSection } from "./default-skills-section";
import { PushSection } from "./push-section";

export default async function AdminDefaultsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.defaults");

  const [keys, models, ocrRows, mcpRows, connectorRows, skillRows, userRows] =
    await Promise.all([
      db
        .select({
          id: cabinetDefaultProviderKeys.id,
          type: cabinetDefaultProviderKeys.type,
          label: cabinetDefaultProviderKeys.label,
          baseUrl: cabinetDefaultProviderKeys.baseUrl,
          isDefault: cabinetDefaultProviderKeys.isDefault,
        })
        .from(cabinetDefaultProviderKeys)
        .orderBy(asc(cabinetDefaultProviderKeys.createdAt)),
      db
        .select({
          providerType: cabinetDefaultModels.providerType,
          modelId: cabinetDefaultModels.modelId,
          label: cabinetDefaultModels.label,
          isDefaultChat: cabinetDefaultModels.isDefaultChat,
        })
        .from(cabinetDefaultModels)
        .orderBy(asc(cabinetDefaultModels.createdAt)),
      db.select().from(cabinetDefaultOcr).limit(1),
      db
        .select({
          id: cabinetDefaultMcpServers.id,
          label: cabinetDefaultMcpServers.label,
          transport: cabinetDefaultMcpServers.transport,
          url: cabinetDefaultMcpServers.url,
          toolsJson: cabinetDefaultMcpServers.toolsJson,
          lastSyncError: cabinetDefaultMcpServers.lastSyncError,
        })
        .from(cabinetDefaultMcpServers)
        .orderBy(asc(cabinetDefaultMcpServers.createdAt)),
      db
        .select({
          id: cabinetDefaultConnectorKeys.id,
          type: cabinetDefaultConnectorKeys.type,
          label: cabinetDefaultConnectorKeys.label,
        })
        .from(cabinetDefaultConnectorKeys)
        .orderBy(asc(cabinetDefaultConnectorKeys.createdAt)),
      db
        .select({
          id: cabinetDefaultSkills.id,
          slug: cabinetDefaultSkills.slug,
          name: cabinetDefaultSkills.name,
          description: cabinetDefaultSkills.description,
        })
        .from(cabinetDefaultSkills)
        .orderBy(asc(cabinetDefaultSkills.name)),
      db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .orderBy(asc(users.name)),
    ]);

  const enabledModelKeys = models.map((m) => `${m.providerType}:${m.modelId}`);
  // Les modèles proposés DÉCOULENT des clés provider configurées.
  const configuredTypes = [...new Set(keys.map((k) => k.type))] as ProviderType[];
  const ocr = ocrRows[0] ?? null;
  const mcpServers = mcpRows.map((s) => ({
    id: s.id,
    label: s.label,
    transport: s.transport,
    url: s.url,
    toolsCount: s.toolsJson?.length ?? 0,
    lastSyncError: s.lastSyncError,
  }));

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-8 md:px-8 md:py-10">
      <header className="mb-8 max-w-2xl">
        <p className="text-xs text-foreground/60 uppercase tracking-wider">
          {t("eyebrow")}
        </p>
        <h1 className="mt-1 font-heading text-3xl tracking-tight">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <div className="space-y-10">
        <DefaultKeysSection keys={keys} />
        <DefaultModelsSection
          configuredTypes={configuredTypes}
          enabledKeys={enabledModelKeys}
        />
        <div className="grid gap-6 md:grid-cols-2">
          <DefaultChatModelSection models={models} />
          <DefaultOcrSection ocr={ocr} providerTypes={configuredTypes} />
        </div>
        <DefaultMcpSection servers={mcpServers} />
        <DefaultConnectorsSection connectors={connectorRows} />
        <DefaultSkillsSection skills={skillRows} />
        <PushSection users={userRows} />
      </div>
    </main>
  );
}
