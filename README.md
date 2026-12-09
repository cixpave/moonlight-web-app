# moonlight-web-app

The web player (front end) that Axon serves through Moonlight Web: the login page, the device and app list, the stream page with its side panel, and the minimal black theme.

Everything in `static/` is copied as-is to `C:\ProgramData\Axon\moonlight-web\static` on each PC that runs Axon.

## Making a change

1. Edit the files in `static/` (on any computer, e.g. a Mac).
2. Commit and push to `main`.
3. Axon checks this repo every couple of minutes and installs the newest `main` on its own. No restart is needed: reload the page in the browser.

Axon → Settings → Updates shows which version of the web player is installed and has a **Check now** button.

## Notes

- Only `static/` is deployed. The server (`web-server.exe`, `streamer.exe`) and its config are not part of this repo.
- An update is refused if `static/index.html` or `static/stream.html` is missing, so a broken push can't blank the site.
- Before each update, Axon keeps the previous copy in `C:\ProgramData\Axon\web-backups` (the last 3).
- The theme lives in `static/styles/minimal.css`; the stream side panel in `static/stream_panel.js`; carousels in `static/carousel.js`.
