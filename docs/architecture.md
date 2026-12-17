# Architecture and API

One Next.js application keeps the prototype small. The React client in app/page.tsx renders Home, Library, Import and Settings and uses native dialogs for item actions. app/api/data/route.ts owns validation, authorization, storage and provider access. The same content and ranking modules can be reused by future clients.

## Data

lib/core.ts defines a versioned ContentItem. The original HTTPS URL survives normalization. Instagram reel, reels, tv and p paths share a shortcode key. Only owner Shortcut saves request the canonical public link preview when text is missing. See shortcut.md for optional licensed media processing. Private links and deleted posts may be impossible to reopen. Redirect-style share links are unsupported. Implement SourceAdapter.parse for a future source, then update link validation and creation together.

Supabase stores the item document in content_items.body with generated category and canonical columns. The unique owner/canonical constraint handles concurrent captures. The database trigger maintains tag and collection relationships, item activity, snooze timestamps and the latest processing state. A save currently belongs to one named collection. Profile rows appear on first save. User preferences hold recurring reminder settings. Deleting an auth user cascades through their data. Removing one save can leave historical events and unused names until account deletion.

Only owner reads are allowed through protected tables. Server writes use the privileged client after Supabase getUser or the fixed Shortcut owner check. The service key bypasses RLS, so preserve every explicit owner filter. The API limits calls per owner per process to 180/minute including 8 processing requests. This is not a distributed abuse control. The local fallback serializes writes within one process and atomically renames a file.

## JSON protocol

POST /api/data with application/json, up to 100,000 bytes. Browser requests need matching Origin and Host, plus Authorization Bearer with the current Supabase access token in hosted mode. The separate Shortcut token only accepts capture, with fields at the top level. Errors have an error string. Duplicate link returns 400.

| op | Other fields | Result |
| --- | --- | --- |
| list | none | items and prefs |
| save | data containing url and optional title, category, notes, tags, collection, details | item |
| edit | id and partial data | updated item |
| process | id | saved AI proposal or Failed item |
| import | links array of 1–40 URLs | newly inserted items |
| delete | id | true |
| prefs | prefs matching preferences schema | preferences |
| erase | none | account and data removed, or demo cleared |

The importer accepts one JSON object shaped like the fixture below. Only the href is imported. Upload limits are 5 MB and 5,000 entries. Extract the JSON yourself from any archive. ZIP, HTML, timestamps and collection reconstruction are outside this parser. The Settings export is a data download, not a restore format.

```json
{"saved_saved_media":[{"string_map_data":{"Saved on":{"href":"https://www.instagram.com/reel/Example/"}}}]}
```

## Processing and ranking

GenericProcessor calls Provider.run with the user's submitted notes only. Output must validate as extracted. RecipeProcessor validates the full recipe shape, using nullable strings and line-separated ingredients with quantities and units. Register a new category by extending the enum and SQL catalog, creating a detail schema and processor, routing the validated category, and adding an editor and tests. Model instructions treat source text as data. There is no tool access. Validation cannot guarantee factual accuracy. Review AI output, which can replace descriptive fields. Missing keys, timeouts or provider errors leave the captured link available.

Age saturates at 30 days since creation or rediscovery (25 points). Context matches a user phrase or defaults to quick recipes (25). A matching meal or quick recipe earns 20, category preference earns 20 and a total time up to 30 minutes earns 10. Expired snoozes return first. Completed entries require opt-in and archived entries stay excluded. Weekly reminders use Monday at the selected local time. The client checks every 30 seconds while open. There is no background worker. Apple Reminders is an independent delivery option.
