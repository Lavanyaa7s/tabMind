# TabMind – Privacy Policy

_Last updated: 5 December 2026_

TabMind – Smart Tab Manager ("TabMind") is a Chrome extension that helps you organise your browser tabs. This policy explains what data TabMind uses and where it goes.

**Short version:** TabMind keeps everything on your device. It has no server, no account, no analytics and no ads. The only time data leaves your device is when you choose to use the optional Gemini AI grouping, and then only tab titles and website names are sent to Google.

## What TabMind reads

- **Your open tabs:** their titles, web addresses (URLs), website icons and tab groups. TabMind needs this to show your tabs, find duplicates, suggest groups and search your tabs.
- TabMind does **not** read the content of web pages. It does not read passwords, form entries, cookies or your browsing history.

## What TabMind stores, and where

All of this is saved in Chrome's local extension storage (`chrome.storage.local`) **on your device only**:

- Workspaces and sessions you save (tab titles, URLs and group names).
- Your settings, including the display name you enter for the greeting.
- Your Gemini API key, if you add one. It is stored separately from other data and is never included in backups you export.

TabMind does not sync this data to any server. The developer cannot see it.

## Optional AI grouping (Google Gemini)

AI grouping is **off by default**. If you turn it on and add your own Gemini API key:

- When you click "Group with AI", TabMind sends **each tab's title and website name** (for example `github.com`) to the Google Gemini API, to get group suggestions back.
- It does **not** send full URLs, page content, cookies or history.
- Before sending, TabMind shows you what will be sent and asks for confirmation (you can turn this prompt off in Settings).
- The request goes directly from your browser to Google, using your own API key. It does not pass through any TabMind server.
- Google handles that data under its own terms. On Gemini's free tier, Google may use requests to improve its products. See the [Gemini API Additional Terms of Service](https://ai.google.dev/gemini-api/terms) and [Google's Privacy Policy](https://policies.google.com/privacy).

Chrome asks for your permission before TabMind can contact the Gemini API at all.

## Sharing and selling

TabMind does not sell, rent or share your data with anyone. It does not use your data for advertising, credit decisions or any purpose other than the tab-management features described above.

## Permissions

- `tabs`, `tabGroups`: to list, group, focus and close your tabs.
- `storage`: to save workspaces, sessions and settings on your device.
- `sidePanel`: to show TabMind next to the page you're on.
- `favicon`: to show website icons.
- Optional access to `generativelanguage.googleapis.com`: only for AI grouping, and only if you allow it.

## Deleting your data

- Go to **Settings → Your data → Clear all TabMind data** to delete everything TabMind has stored.
- Use **Remove** next to your API key to delete just the key.
- Uninstalling TabMind also removes all of its stored data.

## Children

TabMind is not directed at children under 13 and does not knowingly collect their data.

## Changes

If this policy changes, the new version will be posted at this address with a new "Last updated" date.

## Contact

Questions about this policy: **lavanyaarajah07@gmail.com**
