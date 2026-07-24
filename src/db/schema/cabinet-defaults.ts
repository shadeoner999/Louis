import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { providerTypeEnum } from "./provider-keys";
import { connectorTypeEnum } from "./connector-keys";
import { mcpTransportEnum, type CachedMcpTool } from "./mcp-servers";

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
    /**
     * Modèle de chat par défaut du cabinet (au plus un `true`). Copié vers
     * `model_settings.isDefaultChat` du nouvel utilisateur → détermine le
     * modèle présélectionné au démarrage d'une conversation (cf.
     * `chat/page.tsx`), à la place de la constante codée en dur
     * `DEFAULT_MODEL[type]`.
     */
    isDefaultChat: boolean("is_default_chat").default(false).notNull(),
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

/**
 * Serveurs MCP par défaut. Gabarits copiés vers `mcp_servers` du nouvel
 * utilisateur. Les headers d'auth sont chiffrés avec la MÊME clé maître
 * globale → ciphertext copié tel quel. Le `toolsJson` (cache des outils
 * découverts au dernier sync admin) est copié aussi pour que le seat ait
 * les outils immédiatement ; chaque compte peut re-synchroniser ensuite.
 */
export const cabinetDefaultMcpServers = pgTable(
  "cabinet_default_mcp_servers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    label: text("label").notNull(),
    transport: mcpTransportEnum("transport").notNull().default("sse"),
    url: text("url").notNull(),
    headersCiphertext: text("headers_ciphertext"),
    headersIv: text("headers_iv"),
    headersTag: text("headers_tag"),
    toolsJson: jsonb("tools_json").$type<CachedMcpTool[]>(),
    lastSyncedAt: timestamp("last_synced_at"),
    lastSyncError: text("last_sync_error"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("cabinet_default_mcp_label_idx").on(t.label)]
);

export type CabinetDefaultMcpServer =
  typeof cabinetDefaultMcpServers.$inferSelect;
export type NewCabinetDefaultMcpServer =
  typeof cabinetDefaultMcpServers.$inferInsert;

/**
 * Clés connecteurs par défaut (Légifrance/Piste, Pappers). Gabarits copiés
 * vers `connector_keys` du nouvel utilisateur. Credentials chiffrés avec la
 * clé maître globale → ciphertext copié tel quel.
 */
export const cabinetDefaultConnectorKeys = pgTable(
  "cabinet_default_connector_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: connectorTypeEnum("type").notNull(),
    label: text("label").notNull(),
    credentialsCiphertext: text("credentials_ciphertext").notNull(),
    credentialsIv: text("credentials_iv").notNull(),
    credentialsTag: text("credentials_tag").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("cabinet_default_connector_label_idx").on(t.label)]
);

export type CabinetDefaultConnectorKey =
  typeof cabinetDefaultConnectorKeys.$inferSelect;
export type NewCabinetDefaultConnectorKey =
  typeof cabinetDefaultConnectorKeys.$inferInsert;

/**
 * Skills par défaut. Gabarits copiés vers `skills` du nouvel utilisateur
 * (sur conflit `(userId, slug)` : ne pas écraser). L'admin choisit
 * explicitement les skills livrées — cohérent avec le choix produit « pas
 * d'auto-seed vendeur » (cf. `settings/skills/actions.ts`) : ici c'est le
 * cabinet qui valide ce qu'il déploie, pas Louis.
 */
export const cabinetDefaultSkills = pgTable(
  "cabinet_default_skills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    triggerHint: text("trigger_hint").notNull(),
    systemPrompt: text("system_prompt").notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("cabinet_default_skills_slug_idx").on(t.slug)]
);

export type CabinetDefaultSkill = typeof cabinetDefaultSkills.$inferSelect;
export type NewCabinetDefaultSkill = typeof cabinetDefaultSkills.$inferInsert;
