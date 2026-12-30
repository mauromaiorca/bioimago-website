# Releasing a Lab lesson on Zenodo

Each lesson of the BioImago Methods Lab is one record on [Zenodo](https://zenodo.org/), of the type Lesson. Every release is a version of that record with its own DOI. The site shows the lesson. The offline kit is on Zenodo only.

| Record | Lesson | Builder |
|---|---|---|
| BML-000 | Core methods in bioimage analysis, four short exercises | `tools/lab/build.py` |
| BML-001 | Choosing image analysis validation metrics | `tools/validation/build.py` |
| BML-002 | Image formation, context and masking | `tools/masking/build.py` |
| BML-003 | Image registration | `tools/registration/build.py` |

A person publishes each record on zenodo.org. `tools/zenodo/release.py` never does. It prepares the files, keeps the register and checks the published record against the kit that was built here.

## Where things are

| Path | Holds |
|---|---|
| `zenodo/releases.json` | The register. The only place where the version, date, DOI and checksums of a release are written |
| `zenodo/records/common.json` | What the four records share: creator, licences, the statement on AI tools |
| `zenodo/records/bml-00x.json` | The text of one record: title, summary, contents, material, keywords |
| `tools/zenodo/release.py` | The release commands |
| `tools/zenodo/registry.py` | What the lesson builders read from the register |
| `tools/zenodo/standin.py` | A local stand-in for the Zenodo API, for rehearsals without an account |
| `dist/` | Kits and record folders. Not in Git |

The builders follow the register. A lesson without a published release keeps its ZIP on the site. A lesson with one cites the DOI of its latest published release on every page, and its kit is written to `dist/kits/`. A draft changes nothing on the site.

## Once, before the first release

1. Sign in to [Zenodo](https://zenodo.org/) with ORCID and link an institutional e-mail address to the account. Zenodo's help says that records from unverified accounts may be left out by search engines, and that the status of an account is not shown.
2. In [DataCite Commons](https://commons.datacite.org/), sign in with ORCID and turn on the automatic update of the ORCID record. It acts on DOIs registered or updated after that moment.
3. Create the community named in `zenodo/records/common.json`.
4. Fill the field `contribution` in each record file. The sentence on AI tools is written once: `ai_statement` and `ai_tools` in `common.json`, `ai_parts` in the record file of the lesson. The builders write it into the lesson pages, the essay, the review and the README files, and they stop when a hand-edited page words it differently. A change to it therefore needs a rebuild and, while the site serves the kit, a new version. `build` names what is still open, lists every sentence in the kit that words the use of AI tools differently from the record, and names the PDF files, which it cannot read.
5. Rehearse on [sandbox.zenodo.org](https://sandbox.zenodo.org/), which has its own account. See Rehearsals.

## A release

Work on `main` with a clean tree. Read the lesson as a visitor would, in the browser, before every release: the record carries the curator's name for good.

**1. Choose the version.** PATCH for wording and corrections, MINOR for a new or changed exercise, MAJOR when the lesson is reorganised. Commit the changes and run the checks of the README.

**2. Reserve the DOI and register the draft.** Either in the browser:

- First release: [New upload](https://zenodo.org/uploads/new), choose **Get a DOI now!**, then **Save draft**.
- Later release: open the record, choose **New version**, then **Get a DOI now!** and **Save draft**.

~~~sh
python3 tools/zenodo/release.py start BML-002 1.9.0 --doi 10.5281/zenodo.1234567
~~~

or let the script open the draft, with a token in `ZENODO_TOKEN`:

~~~sh
python3 tools/zenodo/release.py start BML-002 1.9.0 --api
~~~

**3. Build.**

~~~sh
python3 tools/zenodo/release.py build BML-002
~~~

This runs the numerical check of the lesson with Node.js, then writes `dist/zenodo/BML-002-v1.9.0/` with the kit, `README.md`, `description.html`, `metadata.json` and `FIELDS.md`. The kit carries its DOI, a `CITATION.cff` and a `SHA256SUMS` file.

**4. Fill the draft.** Upload the kit and `README.md` and fill the form from `FIELDS.md`. Or send files and fields with the token:

~~~sh
python3 tools/zenodo/release.py upload BML-002
~~~

`upload` replaces the descriptive fields of the draft with the ones made here. Add the community in the form.

**5. Publish.** Use **Preview** on Zenodo, read the record, then press **Publish**.

**6. Confirm.**

~~~sh
python3 tools/zenodo/release.py confirm BML-002
~~~

`confirm` reads the public record without a token. It compares DOI, version, file size and MD5 with the kit, checks that the sources still give that kit and stores the all-versions DOI. Then it rebuilds the pages, runs the six builders with `--check` and, with Node.js, the numerical checks of the four lessons. It stops if a page links to a missing file, names an earlier version, or carries the DOI of another lesson in its structured data.

When `confirm` stops after the line "published record matches the kit", the record is public and correct, and only the work here is unfinished. The register goes back to the draft. Correct what the message names and run `confirm` again.

**7. Commit, tag and push** with the four commands that `confirm` prints. The record on Zenodo points to the tag, so the tag must name that commit. The push publishes the site. Commit on the day of `confirm`: the sitemap takes today's date for changed pages. On a later day, run `python3 tools/discovery.py` again first.

**8. Afterwards.** Open the DOI, then run `python3 tools/zenodo/release.py verify BML-002 --remote`. It downloads the kit from Zenodo and checks every file. Check that the record has reached ORCID.

Release BML-002 before BML-003. The BML-003 kit names the DOI of BML-002, so `start BML-003` is refused until BML-002 has a published release.

## What the register guarantees

- A kit is a function of the committed sources and its entry in the register. `verify` rebuilds it and compares the content checksum, which is the SHA-256 of the `SHA256SUMS` file inside the kit. It does not depend on the ZIP library.
- To check an old release, check out its tag and run `verify` there.
- `status` shows each record, whether the sources have changed since the last release, whether the tag exists and whether any page links to a missing file.
- The first release of a record cannot name the all-versions DOI, which Zenodo creates at the first publication. The pages show it once `confirm` has stored it. Later kits carry both.

## Rehearsals

[sandbox.zenodo.org](https://sandbox.zenodo.org/) is a separate copy of Zenodo with its own account and test DOIs under 10.5072. `--sandbox` keeps its own register in `zenodo/sandbox-releases.json` and writes to `dist/sandbox/`. Both stay out of Git and the site is never changed.

In the browser, without a token. Choose **New upload** on the sandbox, then **Get a DOI now!** and **Save draft**:

~~~sh
python3 tools/zenodo/release.py --sandbox start BML-000 1.0.0 --doi 10.5072/zenodo.1234567
python3 tools/zenodo/release.py --sandbox build BML-000
~~~

Upload the two files from `dist/sandbox/zenodo/BML-000-v1.0.0/`, fill the form from `FIELDS.md`, preview and publish on the sandbox. Then:

~~~sh
python3 tools/zenodo/release.py --sandbox confirm BML-000
~~~

It must print "published record matches the kit" and end with "Rehearsal complete. The site was not touched." This route tries the form, the record as Zenodo shows it, and `start --doi`, `build` and `confirm`.

With a token from sandbox.zenodo.org in `ZENODO_SANDBOX_TOKEN`, the script opens and fills the draft. This is the only way to try `start --api` and `upload` on Zenodo's own software:

~~~sh
python3 tools/zenodo/release.py --sandbox start BML-000 1.0.0 --api
python3 tools/zenodo/release.py --sandbox build BML-000
python3 tools/zenodo/release.py --sandbox upload BML-000
python3 tools/zenodo/release.py --sandbox confirm BML-000
~~~

A second version, and the release of BML-003 after BML-002, can be rehearsed in the same way. Neither route rebuilds the pages: `--sandbox confirm` ends before that step.

Without an account, in a throw-away clone:

~~~sh
python3 tools/zenodo/standin.py 8799
export ZENODO_HOST=http://127.0.0.1:8799 ZENODO_STANDIN_TOKEN=rehearsal
~~~

The stand-in follows the published description of the API. It shows that the script is consistent with it, and nothing about Zenodo itself.

## Tokens

`start --api` and `upload` need a personal access token from the Applications page of the Zenodo account. Give it the scope `deposit:write` only. Without `deposit:actions` it cannot publish. Set it in your own terminal for the session and do not write it into a file of this repository. The script sends it to the host it belongs to and refuses redirects.

## When something goes wrong

| Situation | What to do |
|---|---|
| The DOI in the form differs from the one in `FIELDS.md` | Stop. The kit names its DOI. Run `abandon`, then `start` again with the right DOI |
| A source changed after `build` | Run `build` again and replace the files of the draft |
| The draft is no longer wanted | `python3 tools/zenodo/release.py abandon BML-002`, then delete the draft on Zenodo. A reserved DOI that is never published is never registered |
| `confirm` cannot read the record from Zenodo, for example because Zenodo refuses the automatic request | In the browser, open `https://zenodo.org/api/records/NUMBER`, with the number of the record, and save what it shows as a file. Then `python3 tools/zenodo/release.py confirm BML-002 --record-json FILE`. The same checks run on the saved file. That form of the record names one licence only, so the licences are not compared |
| `confirm` stops after "published record matches the kit" | The record is public and correct. The register is a draft again and `git status` shows the pages rebuilt so far. Correct what the message names, then run `confirm` again |
| `confirm` reports a different file | Nothing was changed here. Zenodo lets the owner replace the files of a record for a limited time after publication. Otherwise publish a new version |
| A mistake in title, description or keywords after publication | Edit the record on Zenodo and the record file here. The DOI stays |
| A mistake in the lesson after publication | Correct it on the site, then release a new version |
| `status` reports changed sources | The online lesson is ahead of the archive. The next release brings them together |

## After a lesson is archived

Its earlier ZIP files leave `site/`, so their old addresses stop working. They remain in the history of this repository. Do not add a relation of the kind "is part of" to a record: DataCite does not send such a DOI to ORCID.
