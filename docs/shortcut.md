# Save to ReelRecall on iPhone

Use a configured HTTPS installation. The local demo runs on the Mac's loopback address, which an iPhone cannot reach. Sign in on the web first. Set SHORTCUT_USER_ID to that user's Supabase Auth UUID. Generate a dedicated secret with openssl rand -hex 32 and store it as SHORTCUT_SECRET on the server. Redeploy after setting secrets. This setup supports one Shortcut owner per installation.

1. In Shortcuts create Save to ReelRecall. In Details enable Show in Share Sheet and accept URLs and text.
2. Add Get URLs from Input and Get First Item from List. If there is no URL, show an alert and stop.
3. Optionally use Ask for Input for a caption. Keep the first URL in a separate variable.
4. Add Get Contents of URL targeting https://YOUR-HOST/api/data. Select POST and JSON. Set Authorization to Bearer followed by a space and the dedicated secret. Send the first URL as the text field url. Optionally include notes and category, such as Recipes. Omit category for Other. Do not include a privileged database key.
5. Convert the response to a dictionary. If error exists, show its value and stop. If id is absent, show a failure and stop. Otherwise show Saved.
6. Optionally use Adjust Date to add one day to Current Date. Add New Reminder named Revisit my saved reel with the original URL in Notes and an alert at that date. Allow Reminders access. Apple alerts remain independent of web snoozes and completion.
7. Share a reel from Instagram. Check Library after refreshing and share again to verify Duplicate link. Edit the entry to add notes or request AI processing. Rotate the secret if the shortcut is shared or the phone is lost.

Test from a terminal with HOST, SHORTCUT_SECRET and REEL_URL set in the shell. This creates a save.

```sh
curl -sS "$HOST/api/data" -H "Authorization: Bearer $SHORTCUT_SECRET" \
  -H 'Content-Type: application/json' --data "{\"url\":\"$REEL_URL\"}"
```

For production, set SHORTCUT_SECRET_SHA256 to the SHA-256 hex digest of the exact token without any trailing newline or Bearer prefix. Leave SHORTCUT_SECRET unset on the server. The digest takes precedence. Only the private Shortcut should store the original random token.

### Recipe capture

Use /api/data?reply=text for a short confirmation. Share the reel URL and recipe text together as a single string in the url field. English ingredient lists and method sections are parsed on save. A link alone provides no recipe text. ReelRecall does not fetch the video. Open Edit and paste the caption or choose Read recipe from screenshots. Recognition runs locally and only the resulting text and recipe fields are saved. Check quantities and steps before cooking.

### Automatic enrichment for the owner's Shortcut

After inserting the link, the server requests the canonical Instagram link preview once if there is no shared text. It uses only the Open Graph description, without cookies or redirects. If unavailable, the save stays incomplete. Re-sharing can retry an untouched blank save. Concurrent edits win.

Optional media analysis requires an authorized source. Set RR_MEDIA_ORIGIN to a trusted HTTPS service with GET /reels/{shortcode} returning licensed MP4, WebM, MPEG audio, MP4 audio or WAV below 13 MiB. RR_MEDIA_KEY authenticates this request as a bearer token. With RR_GEMINI_KEY also configured, media and caption are sent to Google Gemini for multilingual speech, frame and text analysis. Only enable for content cleared for this transfer and use an unbilled project to avoid charges. No media resolver or Google credentials are supplied. Missing inputs, quota limits and provider errors retain the caption result. Review the recipe before use.
