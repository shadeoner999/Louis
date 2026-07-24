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

  const [
    keys,
    models,
    ocrRows,
    mcpRows,
    connectorRows,
    skillRows,
    userRows,
  ] = await Promise.all([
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
    <main className="mx-auto w-full max-w-3xl px-6 py-10 md:px-8 md:py-12 space-y-14">
      <header>
        <h1 className="font-heading text-3xl tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">{t("subtitle")}</p>
      </header>

      <DefaultKeysSection keys={keys} />
      <DefaultModelsSection enabledKeys={enabledModelKeys} />
      <DefaultChatModelSection models={models} />
      <DefaultOcrSection ocr={ocr} providerTypes={keys.map((k) => k.type)} />
      <DefaultMcpSection servers={mcpServers} />
      <DefaultConnectorsSection connectors={connectorRows} />
      <DefaultSkillsSection skills={skillRows} />
      <PushSection users={userRows} />
    </main>
  );
}
