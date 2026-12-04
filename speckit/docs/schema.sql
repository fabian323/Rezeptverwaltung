-- Kopie von backend/src/main/resources/db/migration/V1__schema.sql (nur zum Nachlesen; massgeblich ist die Flyway-Migration)
-- Rezeptverwaltung: Grundschema gemäß specs/001-rezeptverwaltung-kernsystem/data-model.md
-- Alle IDs BIGINT (Identity), Zeitstempel TIMESTAMP (UTC). Spaltennamen snake_case.

CREATE TABLE tenant (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    invite_code  VARCHAR(8),
    created_at   TIMESTAMP    NOT NULL,
    CONSTRAINT uk_tenant_invite_code UNIQUE (invite_code),
    CONSTRAINT ck_tenant_status CHECK (status IN ('ACTIVE', 'DISABLED'))
);

CREATE TABLE app_user (
    id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id           BIGINT REFERENCES tenant (id),
    email               VARCHAR(160) NOT NULL,
    display_name        VARCHAR(100) NOT NULL,
    password_hash       VARCHAR(100) NOT NULL,
    role                VARCHAR(20)  NOT NULL,
    status              VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    theme               VARCHAR(10)  NOT NULL DEFAULT 'SYSTEM',
    language            VARCHAR(2)   NOT NULL DEFAULT 'de',
    password_changed_at BIGINT,
    created_at          TIMESTAMP    NOT NULL,
    CONSTRAINT uk_app_user_email UNIQUE (email),
    CONSTRAINT ck_app_user_role CHECK (role IN ('ADMIN', 'TENANT_ADMIN', 'USER')),
    CONSTRAINT ck_app_user_status CHECK (status IN ('ACTIVE', 'LOCKED')),
    CONSTRAINT ck_app_user_theme CHECK (theme IN ('LIGHT', 'DARK', 'SYSTEM')),
    CONSTRAINT ck_app_user_language CHECK (language IN ('de', 'en')),
    CONSTRAINT ck_app_user_tenant CHECK ((role = 'ADMIN' AND tenant_id IS NULL) OR (role <> 'ADMIN' AND tenant_id IS NOT NULL))
);

CREATE TABLE recipe (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id    BIGINT        NOT NULL REFERENCES tenant (id),
    creator_id   BIGINT        NOT NULL REFERENCES app_user (id),
    title        VARCHAR(150)  NOT NULL,
    description  VARCHAR(2000),
    prep_minutes INT           NOT NULL,
    servings     INT           NOT NULL,
    language     VARCHAR(2),
    version      INT           NOT NULL DEFAULT 0,
    created_at   TIMESTAMP     NOT NULL,
    updated_at   TIMESTAMP     NOT NULL,
    CONSTRAINT ck_recipe_language CHECK (language IS NULL OR language IN ('de', 'en'))
);
CREATE INDEX idx_recipe_tenant_title ON recipe (tenant_id, title);
CREATE INDEX idx_recipe_tenant_prep ON recipe (tenant_id, prep_minutes);

CREATE TABLE ingredient (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipe_id  BIGINT        NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
    position   INT           NOT NULL,
    name       VARCHAR(120)  NOT NULL,
    amount     DECIMAL(10,3),
    amount_max DECIMAL(10,3),
    unit       VARCHAR(20)
);
CREATE INDEX idx_ingredient_recipe ON ingredient (recipe_id);

CREATE TABLE recipe_step (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipe_id BIGINT        NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
    step_no   INT           NOT NULL,
    text      VARCHAR(2000) NOT NULL
);
CREATE INDEX idx_recipe_step_recipe ON recipe_step (recipe_id);

CREATE TABLE category (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT      NOT NULL REFERENCES tenant (id),
    name      VARCHAR(60) NOT NULL,
    CONSTRAINT uk_category_tenant_name UNIQUE (tenant_id, name)
);

CREATE TABLE recipe_category (
    recipe_id   BIGINT NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES category (id) ON DELETE CASCADE,
    PRIMARY KEY (recipe_id, category_id)
);

CREATE TABLE recipe_image (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipe_id    BIGINT       NOT NULL REFERENCES recipe (id) ON DELETE CASCADE,
    file_ref     VARCHAR(200) NOT NULL,
    thumb_ref    VARCHAR(200) NOT NULL,
    content_type VARCHAR(40)  NOT NULL,
    position     INT          NOT NULL,
    CONSTRAINT ck_recipe_image_type CHECK (content_type IN ('image/jpeg', 'image/png'))
);
CREATE INDEX idx_recipe_image_recipe ON recipe_image (recipe_id);

CREATE TABLE shopping_item (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id  BIGINT        NOT NULL REFERENCES tenant (id),
    user_id    BIGINT        NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    name       VARCHAR(120)  NOT NULL,
    name_key   VARCHAR(120)  NOT NULL,
    amount     DECIMAL(10,3),
    unit       VARCHAR(20),
    checked    BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP     NOT NULL
);
CREATE INDEX idx_shopping_user_checked ON shopping_item (user_id, checked);
