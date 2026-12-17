## Project rules

- Catalog data access lives only in `src/services/supabaseService.ts` (reads fall back to `src/data/local-data.ts`); components never query the database directly. Why: one place to swap or extend the data source.
- Brand constants live in `src/config/store.config.ts`; editable values (WhatsApp, Instagram, home texts) come from the `store_settings` row and override them. Why: the owner edits them in /admin.
- All WhatsApp message text is built by pure functions in `src/lib/whatsapp.ts`, covered by `whatsapp.test.ts`. Why: message format is a business rule.
- Admin-uploaded photos go to the private `media` bucket and are served through `/api/public/media/*`; store that URL in the database. Why: the workspace blocks public buckets.
- Admin rights come from `user_roles` + `has_role`, enforced by RLS; `/admin` only gates the UI. Why: writes must be refused by the database, not the page.
