# Deployment

1. Use a new Supabase project. Run supabase/migrations/001.sql once in SQL Editor. Configure email/password sign-in, email confirmation, site URL and approved redirect URLs. Test with separate accounts.
2. Copy .env.example to .env.local for a local integration. Supply the project URL and public anon key in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. Store SUPABASE_SERVICE_ROLE_KEY only on the server. Never commit .env.local. Both public values are compiled at build time.
3. Optionally configure the Shortcut pair described in shortcut.md. OPENAI_API_KEY enables explicit processing of notes with an optional OPENAI_MODEL supporting JSON chat output. Without a key, save and manually edit. Do not send sensitive data. Review generated details against the source.
4. For a hosted preview import the repository into Vercel with the Next.js preset, root directory and npm run build. Configure the same variables per environment before building. Keep previews protected. Change auth redirect URLs to the exact HTTPS host. Demo mode is disabled on Vercel. Never expose the local demo through a proxy.
5. Test sign-up, confirmation, sign-in, private saves, duplicates, sign-out and deletion with disposable accounts. Check another account cannot see a unique test URL. Verify the Shortcut, AI failure path and home-screen installation. Before public use add edge limits, monitoring, consent and retention policies, restore testing and a review of hosted permissions. Roll back the application by restoring the prior deployment. Back up data before schema changes.

## Planning estimates

Local demo costs ₹0 in hosted services. The project plan targets ₹0–500 for a personal prototype and estimates ₹500/month at 50 users and ₹1,000/month at 100. These are budget assumptions, not vendor quotes. Quotas, commercial eligibility, domain, email delivery and model usage can change costs. Leave AI off for zero model spend. For a usage forecast multiply monthly input and output tokens by the provider's respective rates and add hosting beyond included quotas.
