# 🎶 Melody Mailbox

Pick a retro music device (boombox, cassette, CD player, iPod, or turntable),
search a song from YouTube, play it, and generate a shareable link with a
personal note for a friend.

## Features
- 5 retro music devices with play animations
- YouTube search (via public Piped instances) + paste-a-link fallback
- Audio playback through the hidden YouTube IFrame player
- Personal note + sender name on shareable links

## Run locally
It's a static site — no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8777
# then open http://localhost:8777
```
