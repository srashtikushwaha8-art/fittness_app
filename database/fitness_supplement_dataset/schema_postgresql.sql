CREATE TABLE IF NOT EXISTS supplements (
    id VARCHAR(12) PRIMARY KEY,
    name TEXT NOT NULL,
    display_name TEXT NOT NULL,
    category TEXT NOT NULL,
    ingredient_or_type TEXT NOT NULL,
    catalogue_form TEXT NOT NULL,
    form_verified BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    claimed_benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
    nutrition_per_serving JSONB,
    serving_size TEXT,
    allergens JSONB NOT NULL DEFAULT '[]'::jsonb,
    safety_notes TEXT,
    contraindications TEXT,
    image_url TEXT,
    image_search_url TEXT,
    image_source TEXT,
    reference_search_url TEXT,
    data_status TEXT NOT NULL DEFAULT 'needs_review',
    slug TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS idx_supplements_category ON supplements(category);
CREATE INDEX IF NOT EXISTS idx_supplements_name ON supplements(name);
CREATE INDEX IF NOT EXISTS idx_supplements_form ON supplements(catalogue_form);
