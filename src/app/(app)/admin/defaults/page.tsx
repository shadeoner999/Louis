import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import {
  cabinetDefaultProviderKeys,
  cabinetDefaultModels,
  cabinetDefaultOcr,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/permissions";
import { DefaultKeysSection } from "./default-keys-section";
import { DefaultModelsSection } from "./default-models-section";
import { DefaultOcrSection } from "./default-ocr-section";
import { PushSection } from "./push-section";

export default async function AdminDefaultsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.defaults");

  const [keys, models, ocrRows, userRows] = await Promise.all([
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
      })
      .from(cabinetDefaultModels),
    db.select().from(cabinetDefaultOcr).limit(1),
    db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .orderBy(asc(users.name)),
  ]);

  const enabledModelKeys = models.map((m) => `${m.providerType}:${m.modelId}`);
  const ocr = ocrRows[0] ?? null;

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10 md:px-8 md:py-12 space-y-14">
      <header>
        <h1 className="font-heading text-3xl tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">{t("subtitle")}</p>
      </header>

      <DefaultKeysSection keys={keys} />
      <DefaultModelsSection enabledKeys={enabledModelKeys} />
      <DefaultOcrSection
        ocr={ocr}
        providerTypes={keys.map((k) => k.type)}
      />
      <PushSection users={userRows} />
    </main>
  );
}
