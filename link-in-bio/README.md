# Srashti — Link in Bio

A clean, minimal, mobile-first link-in-bio page with a soft pastel palette, editorial typography, and smooth scroll animations.

## How to Edit Your Text, Links & Colours

Open `content.js` in any text editor. Everything on the page is controlled from that single file:

- **`profile`**: Edit your name (`"Srashti"`), handle, location, status pill, bio, or add an `avatarUrl`.
- **`theme`**: Change any of the pastel hex codes (`blush`, `lavender`, `sage`, `peach`, `butter`) or background/ink colours.
- **`featured`**: Update or disable (`enabled: false`) the highlighted card at the top.
- **`sections`**: Add, remove, or reorder link groups and individual links.
- **`socials`**: Update your social media URLs.
- **`footer`**: Customize the footer note and share button text.

## Preview Locally

Double-click `index.html` to open it directly in your browser, or serve the folder with any static server:

```bash
python -m http.server 8080 --directory link-in-bio
```
