// server/tests/context.test.js
import { describe, it, expect, vi } from 'vitest';

// Mock the DB-dependent modules so buildContext is tested in isolation
vi.mock('../src/types/registry.js', () => ({
    getType: vi.fn()
}));

vi.mock('../src/models/entries.js', () => ({
    getEntryBySlug: vi.fn(),
    listEntries: vi.fn()
}));

import { buildContext } from './context.js';
import { getType } from '../types/registry.js';
import { getEntryBySlug, listEntries } from '../models/entries.js';

// -- Test fixtures --

const siteConfig = {
    site: { name: 'Test Site', baseUrl: 'http://localhost:3000' },
    server: { port: 3000 }
};

const heroEntry = {
    id: 'ent_abc123',
    content_type_id: 'ct_hero',
    slug: 'welcome-hero',
    status: 'approved',
    fields: { headline: 'Welcome', subhead: 'A subhead' },
    path: null,
    parent_id: null,
    layout_id: null,
    overrides: null,
    created_at: '2026-06-01T10:00:00',
    updated_at: '2026-06-02T12:00:00',
    approved_at: '2026-06-02T12:00:00',
    deleted_at: null
};

// -- Tests --

describe('buildContext', () => {
    it('extracts meta from the entry', () => {
        const ctx = buildContext(heroEntry, siteConfig);

        expect(ctx.meta).toEqual({
            id: 'ent_abc123',
            slug: 'welcome-hero',
            status: 'approved',
            createdAt: '2026-06-01T10:00:00',
            updatedAt: '2026-06-02T12:00:00'
        });
    });

    it('passes siteConfig through unchanged', () => {
        const ctx = buildContext(heroEntry, siteConfig);

        expect(ctx.siteConfig).toBe(siteConfig);
    });

    it('defaults locale to en', () => {
        const ctx = buildContext(heroEntry, siteConfig);

        expect(ctx.locale).toBe('en');
    });

    it('defaults mode to live', () => {
        const ctx = buildContext(heroEntry, siteConfig);

        expect(ctx.mode).toBe('live');
    });

    // it('provides loadEntry as a function', () => {
    //     const ctx = buildContext(heroEntry, siteConfig);

    //     expect(typeof ctx.loadEntry).toBe('function');
    // });

    // it('provides loadEntries as a function', () => {
    //     const ctx = buildContext(heroEntry, siteConfig);

    //     expect(typeof ctx.loadEntries).toBe('function');
    // });

    // describe('loadEntry', () => {
    //     it('returns null when the entry does not exist', () => {
    //         getEntryBySlug.mockReturnValue(null);

    //         const ctx = buildContext(heroEntry, siteConfig);
    //         const result = ctx.loadEntry('hero', 'nonexistent');

    //         expect(result).toBeNull();
    //     });

    //     it('runs the target type driver and returns enriched data', () => {
    //         const faqEntry = {
    //             id: 'ent_faq1',
    //             slug: 'shipping-faq',
    //             status: 'approved',
    //             fields: { headline: 'Shipping FAQ' },
    //             created_at: '2026-06-01T10:00:00',
    //             updated_at: '2026-06-01T10:00:00'
    //         };

    //         const mockDriver = vi.fn((fields, ctx) => ({
    //             ...fields,
    //             enriched: true
    //         }));

    //         getEntryBySlug.mockReturnValue(faqEntry);
    //         getType.mockReturnValue({ driver: mockDriver });

    //         const ctx = buildContext(heroEntry, siteConfig);
    //         const result = ctx.loadEntry('hero', 'shipping-faq');

    //         expect(mockDriver).toHaveBeenCalledWith(
    //             faqEntry.fields,
    //             expect.objectContaining({ meta: expect.objectContaining({ slug: 'shipping-faq' }) })
    //         );
    //         expect(result).toEqual({ headline: 'Shipping FAQ', enriched: true });
    //     });

    //     it('returns raw fields if the driver throws', () => {
    //         const badEntry = {
    //             id: 'ent_bad',
    //             slug: 'broken',
    //             status: 'pending',
    //             fields: { headline: 'Broken' },
    //             created_at: '2026-06-01T10:00:00',
    //             updated_at: '2026-06-01T10:00:00'
    //         };

    //         const brokenDriver = vi.fn(() => { throw new Error('driver exploded'); });

    //         getEntryBySlug.mockReturnValue(badEntry);
    //         getType.mockReturnValue({ driver: brokenDriver });

    //         const ctx = buildContext(heroEntry, siteConfig);
    //         const result = ctx.loadEntry('hero', 'broken');

    //         expect(result).toEqual({ headline: 'Broken' });
    //     });
    // });

    // describe('loadEntries', () => {
    //     it('returns empty array when no entries exist', () => {
    //         listEntries.mockReturnValue([]);
    //         getType.mockReturnValue({ driver: vi.fn() });

    //         const ctx = buildContext(heroEntry, siteConfig);
    //         const result = ctx.loadEntries('hero');

    //         expect(result).toEqual([]);
    //     });

    //     it('runs the driver on each entry and returns enriched array', () => {
    //         const entries = [
    //             { id: 'ent_1', slug: 'one', status: 'approved', fields: { headline: 'One' }, created_at: '2026-06-01T10:00:00', updated_at: '2026-06-01T10:00:00' },
    //             { id: 'ent_2', slug: 'two', status: 'approved', fields: { headline: 'Two' }, created_at: '2026-06-01T10:00:00', updated_at: '2026-06-01T10:00:00' }
    //         ];

    //         const mockDriver = vi.fn((fields) => ({ ...fields, enriched: true }));

    //         listEntries.mockReturnValue(entries);
    //         getType.mockReturnValue({ driver: mockDriver });

    //         const ctx = buildContext(heroEntry, siteConfig);
    //         const result = ctx.loadEntries('hero', { status: 'approved' });

    //         expect(result).toHaveLength(2);
    //         expect(result[0]).toEqual({ headline: 'One', enriched: true });
    //         expect(result[1]).toEqual({ headline: 'Two', enriched: true });
    //         expect(mockDriver).toHaveBeenCalledTimes(2);
    //     });
    // });
});