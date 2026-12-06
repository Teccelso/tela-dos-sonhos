<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
>
> Database schema is version-controlled in `supabase/migrations/`. Create,
> review, and test migrations locally with the Supabase CLI, then commit them
> to GitHub. Never edit the hosted database schema manually in the dashboard
> or through ad-hoc SQL. Deploy committed migrations through the approved
> GitHub Actions workflow after review.
>
> Generated files: do not edit a file whose header says it is automatically
> generated.
>
> AI gateway: keep model calls on Lovable's gateway, and keep
> `LOVABLE_API_KEY` out of browser code.
>
> Connectors: Lovable provides native connectors. `list_connectors` shows
> which are enabled; `add_connector` only returns the dashboard link. When a
> connector is enabled, calls go through the connector gateway and need
> `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
> own key and store it in Secrets.
>
> Secrets: keep secret values out of the repository. Store deployment secrets
> in GitHub Actions Secrets or the appropriate managed secret store.
<!-- LOVABLE:END -->

## Repository workflow
- GitHub `main` is the source of truth for application code, migrations, and agent installers.
- Preserve existing modules and make focused changes.
- Never commit service-role keys, device credentials, pairing codes, or production database passwords.
- Do not apply migrations to production without a reviewed migration and explicit deployment approval.
