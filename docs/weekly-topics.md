# 每周议题 · Preview and release checklist

The existing front page, guest square, reading permissions and public profiles remain in place. The optional topics area joins public questions, answers, curation, clippings, reader issues and in-site follows.

- Preview on the dev server at `/topics?preview=1`. This mode uses labelled fictional sample content and browser-only storage. It does not post content or use real accounts. The separately delivered standalone HTML runs the same preview UI and does not connect to the site.
- In a **non-production project**, apply the two migrations after the existing clippings migration. Test using an anonymous viewer, two readers, and an existing site administrator. Curator operations require the trusted Supabase claim app_metadata.role=admin; an email-only owner whitelist does not supply this claim. Provision the claim for the verified owner in staging and reauthenticate before testing. Never use user_metadata for authority.
- Walk the published flow: owner saves a question draft, anonymous cannot read it, owner publishes, another reader responds, the practical asker can mark that answer helpful, curator selects it for a weekly issue, reader clips and publishes two standalone issues, and the first issue permalink still displays the original ordering and notes.
- Then change the answer to draft or withdraw it. Both the front-page highlight and reader clipping resolve live and must disappear for everyone. Check cross-account access and that older locked articles remain locked.
- Real first issue needs real, explicitly public contributions. Do not seed this sample as authentic content. No production migration, publish, prototype accounts, or changes to existing articles were made in development.
