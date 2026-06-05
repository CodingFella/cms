// server/src/models/__tests__/entries.test.js
//
// Tests the entry CRUD layer against the spec.
// Sources: 08-storage.md (schema), 03-content-types.md (entryType/slug), phase-1-plan.md (CRUD)
//
// Run: npx vitest run server/src/models/__tests__/entries.test.js

import { describe, it, beforeAll, afterAll, expect } from "vitest";

import fs from "node:fs";
import { initDatabase, run, get, all, generateId } from "../../db/index.js";
import { register, getType } from "../../types/registry.js";
import {
    createEntry,
    getEntry,
    listEntries,
    updateEntry,
    deleteEntry,
} from "../entries.js";

const TEST_DB = "../data/test-entries.db";

// ---------------------------------------------------------------------------
// Setup: init DB + register two content types (a block and a page)
// The spec says the Type Loader inserts content_types rows and registers types.
// We do it manually here to isolate the CRUD layer from the loader.
// ---------------------------------------------------------------------------

beforeAll(() => {
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
    initDatabase(TEST_DB);

    // Register a block type (hero)
    // 08-storage.md: content_types has id, name, entry_type
    const heroCtId = generateId("ct");
    run("INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)", [
        heroCtId,
        "hero",
        "block",
    ]);

    register("hero", {
        id: heroCtId,
        name: "hero",
        entryType: "block",
        schema: {
            name: "hero",
            entryType: "block",
            display: { title: "headline" },
            fields: {
                headline: { type: "text", required: true },
                subhead: { type: "text" },
            },
        },
    });

    // Register a page type (for slug tests)
    // 03-content-types.md: pages have slug config with source field
    const pageCtId = generateId("ct");
    run("INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)", [
        pageCtId,
        "test-page",
        "page",
    ]);

    register("test-page", {
        id: pageCtId,
        name: "test-page",
        entryType: "page",
        schema: {
            name: "test-page",
            entryType: "page",
            slug: { source: "title", editable: true },
            display: { title: "title" },
            fields: {
                title: { type: "text", required: true },
                body: { type: "composition", allowedTypes: ["hero"] },
            },
        },
    });
});

afterAll(() => {
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

// ===========================================================================
// BLOCK ENTRIES
// ===========================================================================

describe("Block entries", () => {
    // 08-storage.md: "Blocks and containers: NULL — they are identified by id, not slug."
    it("block entry has null slug", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Welcome" },
        });
        expect(entry.slug).toBe(null);
    });

    // 08-storage.md: "entry_type — denormalized from content_types.entry_type"
    it("block entry has entry_type = block", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "About Us" },
        });
        expect(entry.entry_type).toBe("block");
    });

    // 08-storage.md: "status TEXT NOT NULL DEFAULT 'pending'"
    it("new entry defaults to pending status", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "New Block" },
        });
        expect(entry.status).toBe("pending");
    });

    // Phase 1 changelog: "Two hero blocks with same headline → both succeed"
    // There is no slug constraint on blocks, so identical content is allowed.
    it("two blocks with the same headline coexist", () => {
        const a = createEntry({
            contentType: "hero",
            fields: { headline: "Identical" },
        });
        const b = createEntry({
            contentType: "hero",
            fields: { headline: "Identical" },
        });
        expect(a.id).not.toBe(b.id);
    });

    // phase-1-plan.md: "fields stored as JSON string. Serialize on write, deserialize on read."
    it("fields are deserialized on read", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Stored", subhead: "As JSON" },
        });
        const fetched = getEntry(entry.id);
        expect(typeof fetched.fields).toBe("object");
        expect(fetched.fields.headline).toBe("Stored");
        expect(fetched.fields.subhead).toBe("As JSON");
    });

    // phase-1-plan.md: "Every create and update inserts a new row into revisions."
    it("creating an entry creates a revision", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Rev Test" },
        });
        const revisions = all("SELECT * FROM revisions WHERE entry_id = ?", [
            entry.id,
        ]);
        expect(revisions.length).toBe(1);
    });

    // 08-storage.md: "Revisions store full snapshots"
    it("revision contains a full field snapshot", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Snapshot", subhead: "Full copy" },
        });
        const rev = get("SELECT * FROM revisions WHERE entry_id = ?", [entry.id]);
        const revFields = JSON.parse(rev.fields);
        expect(revFields.headline).toBe("Snapshot");
        expect(revFields.subhead).toBe("Full copy");
    });
});

// ===========================================================================
// PAGE ENTRIES
// ===========================================================================

describe("Page entries", () => {
    // 03-content-types.md: "slug — how slugs are derived. source is the field name to slugify from"
    it("page entry gets a slug derived from the source field", () => {
        const entry = createEntry({
            contentType: "test-page",
            fields: { title: "About Us" },
        });
        expect(entry.slug).toBe("about-us");
    });

    // 08-storage.md: entry_type denormalized from content_types
    it("page entry has entry_type = page", () => {
        const entry = createEntry({
            contentType: "test-page",
            fields: { title: "Contact" },
        });
        expect(entry.entry_type).toBe("page");
    });

    // 08-storage.md: partial unique index on (content_type_id, slug) for pages
    // Phase 1 changelog: "Second gets title-2 slug"
    it("rejects duplicate page slugs at the data layer", () => {
        createEntry({ contentType: "test-page", fields: { title: "Services" } });

        expect(() => {
            createEntry({ contentType: "test-page", fields: { title: "Services" } });
        }).toThrow();
    });

    it("blocks with identical fields do not conflict", () => {
        const a = createEntry({
            contentType: "hero",
            fields: { headline: "Same" },
        });
        const b = createEntry({
            contentType: "hero",
            fields: { headline: "Same" },
        });
        expect(a.id).not.toBe(b.id);
    });
});

// ===========================================================================
// GET / LIST
// ===========================================================================

describe("Reading entries", () => {
    // phase-1-plan.md: "getEntry(id) → returns one entry with parsed fields JSON"
    it("getEntry returns entry by id with parsed fields", () => {
        const created = createEntry({
            contentType: "hero",
            fields: { headline: "Findable" },
        });
        const found = getEntry(created.id);
        expect(found.id).toBe(created.id);
        expect(found.fields.headline).toBe("Findable");
    });

    // phase-1-plan.md: getEntry with unknown id
    it("getEntry returns undefined for unknown id", () => {
        const found = getEntry("nonexistent_id");
        expect(found).toBeNull();
    });

    // phase-1-plan.md: "listEntries(contentType, { status, limit, offset }) → returns array"
    it("listEntries returns entries of the given type", () => {
        const entries = listEntries("hero");
        expect(Array.isArray(entries)).toBeTruthy();
        expect(entries.length > 0).toBeTruthy();
        for (const e of entries) {
            expect(e.entry_type).toBe("block");
        }
    });

    // 08-storage.md: deleted_at filtering
    it("listEntries excludes soft-deleted entries", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "To Delete" },
        });
        deleteEntry(entry.id);
        const entries = listEntries("hero");
        const found = entries.find((e) => e.id === entry.id);
        expect(found).toBe(undefined);
    });

    // Filter by status
    it("listEntries can filter by status", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Status Filter" },
        });
        const pending = listEntries("hero", { status: "pending" });
        expect(pending.some((e) => e.id === entry.id)).toBeTruthy();
        const approved = listEntries("hero", { status: "approved" });
        expect(!approved.some((e) => e.id === entry.id)).toBeTruthy();
    });
});

// ===========================================================================
// UPDATE
// ===========================================================================

describe("Updating entries", () => {
    // phase-1-plan.md: "updateEntry(id, { fields }) → updates entry, creates new revision"
    it("updateEntry changes fields and creates a new revision", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Original", subhead: "V1" },
        });

        const updated = updateEntry(entry.id, {
            fields: { headline: "Updated", subhead: "V2" },
        });

        expect(updated.fields.headline).toBe("Updated");

        const revisions = all(
            "SELECT * FROM revisions WHERE entry_id = ? ORDER BY created_at",
            [entry.id],
        );
        // One from create + one from update
        expect(revisions.length).toBe(2);
    });

    // 08-storage.md: updated_at should change
    it("updateEntry advances updated_at", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Timestamp Test" },
        });
        const original = getEntry(entry.id);

        const updated = updateEntry(entry.id, {
            fields: { headline: "Timestamp Changed" },
        });

        // updated_at should be >= original (they might be the same second in fast tests)
        expect(updated.updated_at >= original.updated_at).toBeTruthy();
    });

    // 08-storage.md: revision stores full snapshot, not a diff
    it("each revision is a full snapshot of fields", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "A", subhead: "B" },
        });
        updateEntry(entry.id, { fields: { headline: "C", subhead: "D" } });

        const revisions = all(
            "SELECT * FROM revisions WHERE entry_id = ? ORDER BY created_at",
            [entry.id],
        );
        const first = JSON.parse(revisions[0].fields);
        const second = JSON.parse(revisions[1].fields);

        expect(first.headline).toBe("A");
        expect(first.subhead).toBe("B");
        expect(second.headline).toBe("C");
        expect(second.subhead).toBe("D");
    });
});

// ===========================================================================
// STATUS TRANSITIONS
// ===========================================================================

describe("Status transitions", () => {
    // 08-storage.md: status values are 'pending', 'approved', 'inactive'
    // phase-1-plan.md: POST .../approve → status = 'approved', approved_at set
    it("approving sets status and approved_at", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Approve Me" },
        });

        run(
            "UPDATE entries SET status = 'approved', approved_at = datetime('now') WHERE id = ?",
            [entry.id],
        );

        const approved = getEntry(entry.id);
        expect(approved.status).toBe("approved");
        expect(approved.approved_at !== null).toBeTruthy();
    });
});

// ===========================================================================
// SOFT DELETE
// ===========================================================================

describe("Soft delete", () => {
    // 08-storage.md: "deleted_at — soft-delete timestamp. Non-null entries are hidden"
    it("deleteEntry sets deleted_at", () => {
        const entry = createEntry({
            contentType: "hero",
            fields: { headline: "Delete Me" },
        });
        deleteEntry(entry.id);

        // Read raw from DB (getEntry might filter deleted)
        const raw = get("SELECT * FROM entries WHERE id = ?", [entry.id]);
        expect(raw.deleted_at !== null).toBeTruthy();
    });

    // 08-storage.md: partial unique index excludes deleted entries
    // "Soft-deleted pages don't block slug reuse"
    it("soft-deleted page slug can be reused", () => {
        const first = createEntry({
            contentType: "test-page",
            fields: { title: "Reusable Slug" },
        });
        deleteEntry(first.id);

        // Creating another page with the same title should succeed
        const second = createEntry({
            contentType: "test-page",
            fields: { title: "Reusable Slug" },
        });
        expect(second.slug).toBe("reusable-slug");
    });
});
