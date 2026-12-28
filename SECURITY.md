# Security and data handling

Report suspected exposure privately to the maintainer. Exclude raw audio, documents, tokens, cookies and request bodies. Rotate compromised credentials immediately through the provider.

* Keep Gemini, Tavily and database access credentials only on the API host. Never put them in a NEXT_PUBLIC variable. Only a Supabase publishable key is intended for client use.
* Guests hold a random bearer token in browser storage. The API stores its SHA-256 digest as the owner. Losing the token loses access. Shared browsers also share device tasks. Use Privacy to export and erase data before clearing browser storage.
* App data deletion does not remove a Supabase Auth identity. Uploaded audio is processed transiently. Browser recognition and hosted providers may receive content. Documents and quoted passages can persist independently. Delete both when necessary.
* Keep the production CORS origin exact. Use an unprivileged database role subject to RLS. The REST gateway requires its own independent server secret. Never grant an unscoped client access to records.
* Treat generated claims and uploaded text as untrusted. Verification checks reference IDs only. No account actions run from model output.
* Before a broad rollout add shared quotas, isolated file parsers, abuse monitoring, retention jobs and an independent access-control review. The current limiter is per process.
