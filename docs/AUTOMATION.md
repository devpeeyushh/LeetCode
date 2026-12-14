# Automation

This repository uses the included Chrome Manifest V3 extension. It observes the submission requests and responses already made by your LeetCode tab. It does not fetch LeetCode history, read cookies, poll LeetCode, or copy problem statements. It captures the submitted payload instead of a subsequently edited editor buffer. Support for the live interface must be confirmed by a real accepted submission after installation; endpoint changes can require maintenance.

## One-time installation

1. Keep a permanent local copy of this repository. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the `extension` folder. Leave that folder in place.
2. Create a GitHub **fine-grained personal access token** at <https://github.com/settings/personal-access-tokens/new>. Select owner `devpeeyushh`, **Only select repositories → LeetCode**, and **Repository permissions → Contents: Read and write**. Metadata read access is implicit. No Actions, Workflows, Administration or all-repositories access is required. Choose an expiry and rotate before it expires. Do not paste tokens in chat, commit them, or enter them on LeetCode.
3. Open the extension's popup, paste the token, and save. It is stored in `chrome.storage.local`, restricted to trusted extension contexts, and transmitted only to `https://api.github.com`. Browser storage is not an encrypted secret vault. The token is never sent to page scripts or logged. The repository destination is fixed in `github.js`.
4. Disable automatic sync in any other LeetCode extension to avoid competing writes. Reload LeetCode after loading this extension, open a problem, submit your own C++ solution, and wait for Accepted.
5. Confirm the badge is **OK**, pending uploads are zero, and the repository contains your exact submitted code at `LeetCode/<Difficulty>/<number>-<Title>.cpp`, plus its README row. Submit identical code again to verify no duplicate file; submit a changed accepted solution to verify overwrite.

The repository must have an initial commit before the extension can use Git Data APIs. The supplied `.gitkeep` files preserve empty difficulty folders. The initial README and tracking ledger are included. No daily Git commands, cloud scheduler, server or LeetCode session secret are needed. Chrome must be running with the extension enabled when submitting. Browser shutdown before capture finishes may lose the event; reopen and check status. Unpacked extensions do not update automatically; reload the extension after installing reviewed updates. Use the same browser profile to retain credentials and retry queue.

## Tracking rules

Only a successful Accepted check associated with an observed submit request is queued. Difficulty and title come from problem metadata already returned to the browser. Missing metadata causes a visible error rather than a guessed classification. C++ variants map to `.cpp`. A problem/language pair has one tracked file. Newer accepted code replaces that file; reprocessing the same submission makes no commit. Older submission IDs cannot overwrite a newer tracked solution. Different languages use different extensions and count as one solved problem.

The extension makes one non-forced Git commit containing the solution, `.leetcode/solutions.json`, and generated README section. It preserves the existing Git tree and README prose outside its markers. Renames delete only the previously tracked path. Untracked files at a target path block sync for review. Four attempts resolve branch races by rereading the head. Failed uploads remain in the local queue, retried every five minutes and on browser startup; later items wait behind a failing item. Authentication failures require token repair. No claimed runtime improvement is inferred: the newest accepted solution is retained. Reprocessing the same submission and code makes no commit. A newer submission with identical code updates its ID in the ledger so a later history import cannot overwrite it with older code; the solution file remains unique.

README totals represent **unique accepted problems archived here**, not the entire LeetCode account until history is imported. Progress bars show difficulty shares of the archived total; they do not claim progress against an unknown changing catalogue. Dates are README update dates in Asia/Kolkata, not fabricated submission dates. Submission IDs are retained for ordering; no backdated commits are created.

## Historical import

LeetCode's current terms prohibit scraping and unattended processes while logged out. This project intentionally provides no crawler. Use your own authorised data export or a locally retained record of your own accepted submissions. Do not claim that access to a logged-in account alone gives permission for automated scraping. If an official export lacks code or difficulty, obtain a permitted source before importing; do not fill missing fields with invented solutions or metadata.

Use the popup's **Authorised history import** file selector with a JSON array. Every record must contain: `number` (numeric string), `title`, `slug`, `difficulty` (`Easy`, `Medium` or `Hard`), `language` (`cpp` for C++), `status` (`Accepted`), `submissionId` (the original numeric ID), and `code` (the exact accepted source). The importer validates fields but cannot independently attest the provenance of a supplied export. Review its provenance before importing. The whole array is validated before queueing; maximum 5,000 records/20 MB. Never include credentials or cookies. No synthetic export is included in the portfolio. Tests use explicitly synthetic fixtures outside solution folders.

## Troubleshooting and maintenance

* **403 / Resource not accessible by integration:** repository ownership alone does not grant a GitHub App write permission. Check <https://github.com/settings/installations>, configure the ChatGPT/Codex installation to include this repository, and approve any offered Contents write request. If that App does not request Contents write, repository selection cannot fix its capability; use the repository-scoped token in this extension. Do not grant broad OAuth `repo` scope simply to resolve this error.
* **KEY:** configure the token. **!**: open the popup for the failure; the queue is retained. Correct authentication, rate-limit or branch protection issues, then Retry. A repository ruleset requiring PRs may prevent direct commits; choose a workflow compatible with that rule rather than bypassing it.
* **Capture incomplete:** make sure the extension was loaded before opening the problem, reload LeetCode, and keep the tab open through acceptance. Check whether LeetCode changed its submit, check, or GraphQL response fields. Relevant code: `bridge.js`. No periodic LeetCode calls are used as a fallback.
* **Untracked solution file:** inspect the existing file and ledger; reconcile them deliberately. Do not delete unrelated files. Keep README markers intact.
* **Expired token:** create a replacement with the same one-repository Contents permission, save it in the popup, and retry. Revoke the old token. Forget token removes the credential without deleting queued solutions.
* Do not uninstall the extension or clear its storage while uploads are pending. Source code in the queue is local to this browser profile. Git history preserves earlier committed solutions; GitHub outages cannot be solved locally.
* Run `npm test` with Node 22+ after changes. No dependencies are required. Tests cover classification, original-code capture, rejected submissions, updates, duplicates, README output, file preservation, concurrent branch writes, and failures using a mocked GitHub API. A passing mock test does not establish live service compatibility.

## Research and policy references

Reviewed on 2026-12-14:

* [LeetHub 3](https://github.com/raphaelheinz/LeetHub-3.0) and its [releases](https://github.com/raphaelheinz/LeetHub-3.0/releases) support difficulty subfolders, but document layout limitations, an editor timing race and manual history synchronisation. Its browser OAuth prompt requests broad public/private `repo` access.
* [LeetSync](https://github.com/LeetSync/LeetSync) offers browser-to-repository synchronisation. Its advertised repository layout is not evidence that it satisfies this exact flat-file layout and atomic README requirement.
* [Direct-token LeetSync implementation](https://github.com/deepakbhavsar43/LeetSync) illustrates a scoped-token approach, but reads the current editor and groups by topic. This project uses independent code and captures the original submission payload.
* Scheduled cookie-based custom scripts require exporting a LeetCode session and authenticated automated retrieval. They were rejected for credential exposure, session expiry, and policy concerns.
* [LeetCode terms](https://leetcode.com/terms/), [GitHub token guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens), [Chrome extension storage](https://developer.chrome.com/docs/extensions/reference/api/storage).

Passive browser observation reduces requests and avoids scraping, but is not an endorsement or written permission from LeetCode. Follow platform policy changes; seek confirmation from LeetCode if its rules do not permit your intended use.
