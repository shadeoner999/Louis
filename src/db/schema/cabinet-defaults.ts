import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { providerTypeEnum } from "./provider-keys";

/**
 * Configuration de BASE définie par l'administrateur du cabinet, appliquée
 * comme défaut à la création de chaque compte utilisateur (cf.
 * `lib/cabinet-defaults/apply.ts`). Objectif : un collaborateur dispose d'un
 * seat fonctionnel dès sa première connexion (clé provider, modèles, OCR)
 * sans que l'admin ait à se connecter sur chaque compte.
 *
 * Modèle retenu : COPIE à la création (pas de config partagée vivante). Les
 * lignes ci-dessous sont des GABARITS, copiés dans les tables par-utilisateur
 * (`provider_keys`, `model_settings`, `ocr_settings`). L'utilisateur reste
 * libre de tout modifier ensuite. L'admin peut re-pousser les défauts vers des
 * comptes existants (action explicite, jamais de synchro automatique).
 *
 * NB : les clés sont chiffrées avec la MÊME clé maître globale (`crypto.ts`,
 * `ENCRYPTION_KEY`) que les clés par-utilisateur → le ciphertext est copié tel
 * quel au seed, sans re-chiffrement.
 */

export const cabinetDefaultProviderKeys = pgTable(
  "cabinet_default_provider_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: providerTypeEnum("type").notNull(),
    label: text("label").notNull(),
    apiKeyCiphertext: text("api_key_ciphertext").notNull(),
    apiKeyIv: text("api_key_iv").notNull(),
    apiKeyTag: text("api_key_tag").notNull(),
    baseUrl: text("base_url"),
    /** Marque la clé par défaut de son type — copiée telle quelle. */
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("cabinet_default_keys_label_idx").on(t.label)]
);

export type CabinetDefaultProviderKey =
  typeof cabinetDefaultProviderKeys.$inferSelect;
export type NewCabinetDefaultProviderKey =
  typeof cabinetDefaultProviderKeys.$inferInsert;

/**
 * Modèles activés par défaut. Présence d'une ligne = modèle disponible dans
 * les pickers du nouvel utilisateur (copié vers `model_settings` enabled=true).
 */
export const cabinetDefaultModels = pgTable(
  "cabinet_default_models",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    providerType: text("provider_type").notNull(),
    modelId: text("model_id").notNull(),
    label: text("label").notNull(),
    hint: text("hint"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("cabinet_default_models_provider_model_idx").on(
      t.providerType,
      t.modelId
    ),
  ]
);

export type CabinetDefaultModel = typeof cabinetDefaultModels.$inferSelect;
export type NewCabinetDefaultModel = typeof cabinetDefaultModels.$inferInsert;

/**
 * Préférence OCR par défaut — singleton (une seule ligne id=1), miroir de
 * `ocr_settings`. Pour le mode `vision`, on référence un TYPE de provider (et
 * non un id de clé) : au seed, on résout la clé copiée de ce type dans le
 * compte du nouvel utilisateur. `null` partout = mode `auto` (défaut).
 */
export const cabinetDefaultOcr = pgTable("cabinet_default_ocr", {
  id: integer("id").primaryKey().default(1),
  // "auto" | "mistral" | "vision" | "tesseract"
  mode: text("mode").notNull().default("auto"),
  // Pour le mode "vision" : type de provider + modèle multimodal à utiliser.
  providerType: text("provider_type"),
  modelId: text("model_id"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type CabinetDefaultOcr = typeof cabinetDefaultOcr.$inferSelect;
