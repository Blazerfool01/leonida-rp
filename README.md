# Leonida: Two Lives for GitHub Pages

The ready-to-publish dashboard is in `docs/`. It runs in a browser without sign-in. The editable React source is in `src/`.

## Publish on GitHub Pages

1. Extract the ZIP. Add its contents to a public GitHub repository, preserving the folders. Check that `docs/index.html` is present directly under the repository’s `docs` folder.
2. In **Settings → Pages**, choose **Deploy from a branch**. Select **main** and **/docs**, then save. Use your default branch if it has a different name.
3. Open the published URL shown under **Settings → Pages**. For an AI that reads plain text, share the published URL with `campaign-context.txt` appended. The site also includes `llms.txt`.

If you’re using GitHub’s web uploader, upload the extracted folders. Uploading the ZIP itself leaves it as a downloadable archive.

## Journals and audits

The public reference starts at `PRELAUNCH-001`. Scene outcomes and other changes are saved in the current browser at that site address. To carry a played campaign into another AI conversation, use **Canon & Checkpoint → Checkpoint data → Copy session handoff** and share the text you want it to use.

**Integration audit** provides a read-only request for a conversation with the three authorised sources connected, plus an importer for the returned player-facing JSON. The public files contain the starting reference and general campaign rules. Live records, private source links and credentials stay outside the export.

## Edit and rebuild

Use Node.js 24. From the extracted folder:

```sh
npm ci
npm run dev
```

Run `npm run build:pages` to build the Pages artifact into `dist/`. The checked-in `docs/` site serves legacy branch deployment until Pages switches to Actions. Static assets use relative paths for the Pages project directory.

## Publish synchronized snapshots

See [publication operations](PUBLICATION.md) for setup, approvals, sandbox isolation, and GitHub Actions deployment.
