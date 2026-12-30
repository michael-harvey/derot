# derot
Derot YouTube extension: removes the home feed, Shorts, related videos, autoplay, end screens, comments and notifications. The popup has a switch for each, grouped by YouTube page.

## Try it
1. Open `chrome://extensions` and turn on Developer mode.
2. Click **Load unpacked** and choose this folder.
3. Reload any open YouTube tabs.

## Files
- `features.js`: the sections, their switches and the defaults
- `content.css`: everything that gets hidden; fix selectors here when YouTube changes
- `content.js`: redirects, autoplay, thumbnails, tab title and the Shorts search filter
- `index.html`, `index.js`, `popup.css`: the popup
- `sharing.js`: exports settings as a JSON file or text, and checks imports
- `store/`: Chrome Web Store text and screenshots

## Package for the store
```sh
rm -f store/derot.zip && zip store/derot.zip manifest.json *.js *.css index.html logo.png icons/*.png
```
