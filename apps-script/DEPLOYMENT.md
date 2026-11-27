# Account deletion rollout

Prepared against main commit 0601595; frontend Build 276. The owner confirmed deployment of Code.gs to the existing Apps Script web app on 2026-11-27.

1. Open the existing KabClick Apps Script project (1pcoWnro_lX-cDeTvaeEF3UnG1kjdjSOSX_ke7aA2iwRTgSrK9AoYZRAu).
2. Back up the current source. Compare it with the supplied source before replacing it with Code.gs; retain any newer server changes.
3. Deploy > Manage deployments > edit the existing web app > New version > Deploy. Keep the existing URL and deployment identity/access configuration.
4. Use a disposable registered Google test account to POST deleteAccount with its accessToken, matching email and confirm:true. Verify its registration rows are physically removed and another user's row is unchanged. Do not use a real customer account for testing.
5. Only after server verification, deploy index.html and privacy.html. Keep sw.js unchanged.
6. On a physical iPhone/iPad: sign in, open the account menu, choose the button below sign-out, cancel once, then repeat and confirm deletion. Verify the completion message, login screen, removal of the registration row and local settings, and new registration on later sign-in. Record this flow for App Review.
7. Confirm Google Drive PDFs, Sheets and folders remain owned and controlled by the user, as disclosed in the confirmation and privacy policy. This change deletes KabClick registration, not the Google account or user-owned financial documents. Other devices' local caches are not remotely erased.

The UI requires both ok:true and deleted:true. Older server deployments return an error rather than false success. No production receipts or registrations were deleted during automated tests.

Automated checks: node tests/account-deletion.cjs, all existing tests/*.cjs, inline JavaScript and Code.gs syntax, git diff --check. The owner confirmed a live Google test-account deletion: its registration row was removed, the success message appeared and the app returned to login. Physical iOS recording and production UI verification remain pending.

The source registration routine now retains its script lock through welcome-email tracking writes so a concurrent deletion cannot shift its target row onto another customer.
