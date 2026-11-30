# Leonida publication operations

Use Node.js 24. Run `npm ci`, `npm test`, and `npm run build:pages` from the repository root. The Pages build empties `dist/`, builds the site, and copies in validated releases from `publication/`. The checked-in legacy site is outside the build output. The browser uses same-origin JSON and has no source credentials.

## Set up one database per channel

1. Apply the campaign schema and guarded operations to a new sandbox project. Apply `database/publication.sql` separately to each database after that database has passed its release review. A canonical installation already has its own campaign schema.
2. As the database owner, insert exactly one environment into `leonida_publication.channel`: `sandbox` or `canonical`. Use `database/sandbox-fixture.sql` only on the separate sandbox. Keep separate Notion records, database connections and test fixtures.
3. Grant a dedicated database login membership in `leonida_publication_reader` for GitHub Actions. Grant membership in `leonida_publication_approver` to a different operator login. Store their TLS-verified connection strings separately. Verify the **actual logins** as well as the role grants, including denials for raw campaign data, checkpoints, and guarded writes. Keep both schemas out of the Supabase Data API exposed schemas.
4. Keep unresolved exposure review, GitHub environment access policy, and end-to-end sandbox verification as gates for the canonical channel.

## Review and queue a publication

Use the player-facing Notion record and a read-only projection of the persisted Supabase state to prepare an approved JSON file outside the checkout. `src/campaign/public-snapshot.mts` defines the exact review format. Event entries carry the public text and links to other approved records. Use explicit nulls for withheld amounts and unknown time. Include any approved state changes in the same projection as the event. Any edited projection requires a new approval request. Never infer public approval from the source visibility label.

With the approver connection in `LEONIDA_PUBLICATION_DATABASE_URL`, invoke the following after verifying the significant event was committed.

```text
node scripts/approve-publication.mjs --environment sandbox --file <reviewed-file> --request <stable-uuid> --event <persisted-event-id>
```

Omit the event only for a reviewed, prelaunch baseline before event approvals begin. Use `--launch` only with explicit player authorization for canonical progression. Reuse the same UUID for a transport retry. A conflicting reuse fails. The workflow never replays an RP event or financial write.

Set `LEONIDA_DISPATCH_TOKEN` in the restricted operator session to request the workflow immediately after approval. The credential needs GitHub Actions write for this repository. With a missing token or failed dispatch, the approval stays queued for manual or scheduled recovery. The workflow checks only approved projections. An owner may hold a malformed queued approval in `leonida_publication.held_approvals` with a reason before submitting a replacement under a new UUID. Existing public copies need separate remediation if an approved release is later found to contain restricted information.

## Deploy through GitHub Actions

1. Review the branch and public history. Verify the Pages publishing source and whether repository policies permit an Actions bot to make a normal fast-forward commit of approved releases to `main`. Preserve branch protections. If automated commits are prohibited, choose a compliant durable release branch or storage destination before activation.
2. On the approved default branch, configure Pages to publish using GitHub Actions. Restrict the `leonida-publication` and `github-pages` environments to trusted runs from `main`. Store the two read-only URLs as environment secrets named `LEONIDA_SANDBOX_DATABASE_URL` and `LEONIDA_CANONICAL_DATABASE_URL` as each channel is enabled.
3. Set `LEONIDA_PAGES_DEPLOY` and `LEONIDA_SANDBOX_SYNC` to `true` after sandbox deployment approval. Leave `LEONIDA_CANONICAL_SYNC` unset until exposure cleanup and live sandbox verification pass. Manually run **Publish Leonida** to test the first deploy. Run the same workflow to retry a failed deployment. The source cursor advances with the durable release commit and the deployed manifest comparison confirms when Pages serves that revision.
4. Test the deployed browser with a newly approved synthetic event. Measure dispatch-to-Pages and Pages-to-browser time separately. The browser requests the manifest every 30 seconds while active and retains the previous verified revision during a failure. Test a reload and local journal edits in both environments. Test sufficient funds, duplicate requests, concurrent financial writes and committed restore in sandbox before a canonical launch.
