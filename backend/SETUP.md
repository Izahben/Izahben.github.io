# Connect the dashboard and bookings (about 5 minutes, free)

1. Signed in to your Gmail, open https://sheets.new and name the sheet `Portfolio data`.
2. Choose **Extensions > Apps Script**. Delete what is there, paste all of `Code.gs`, and save.
3. Pick **setup** in the function list and press **Run**. Google asks for permission. It may warn that the app is not verified, because you wrote it yourself: choose **Advanced**, then go to the project, then allow.
4. Your secret key appears in the **Execution log**. Save it somewhere safe. Never put it in this repository.
5. Press **Deploy > New deployment**, choose type **Web app**. Execute as **Me**, access **Anyone**. Press **Deploy** and copy the address ending in `/exec`.
6. Put that address in `data/site.json` as `backend`, run `python3 build.py`, and push.

The address is public and safe to share. The key is not. Lost the key? Run `newKey` in Apps Script.
If you edit `Code.gs` later, use **Deploy > Manage deployments > Edit > New version** so the address stays the same.
