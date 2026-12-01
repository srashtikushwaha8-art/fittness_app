/**
 * ============================================================================
 *  SRASHTI — LINK IN BIO CONTENT & THEME CONFIGURATION
 * ============================================================================
 *  Edit any text, links, or pastel colours below. Save the file and refresh
 *  your browser to see your changes immediately.
 */

window.BIO_CONFIG = {
  // 1. HEADER & PROFILE
  profile: {
    name: "Srashti",
    handle: "@srashti",
    // Optional: set avatarUrl to an image path (e.g. "./avatar.jpg") or leave ""
    // to display a minimalist monogram badge ("S").
    avatarUrl: "",
    monogram: "S",
    statusPill: "Open for collaborations",
    bio: "Designer, storyteller & mindful creator. Curating calm digital spaces, visual notes, and everyday inspiration.",
    location: "Based in India",
  },

  // 2. PASTEL COLOUR PALETTE
  // Change any hex code to customize your personal palette.
  theme: {
    pageBackground: "#FAF7F4",      // Warm ivory canvas
    surface: "#FFFFFF",             // Card background
    surfaceMuted: "#F4EFEA",        // Soft warm stone
    inkPrimary: "#242024",          // Deep charcoal text
    inkSecondary: "#6B646B",        // Muted plum-grey text
    borderSoft: "#EAE2DA",          // Delicate hairline border
    pastels: {
      blush: "#F5E1E4",
      lavender: "#EAE4F5",
      sage: "#E3EDE4",
      peach: "#F8E8DA",
      butter: "#F7F1D8",
    },
  },

  // 3. FEATURED HIGHLIGHT CARD (shown right under the header)
  featured: {
    enabled: true,
    eyebrow: "Latest Release",
    title: "The Pastel Minimalist Journal",
    description: "A gentle weekly letter on slow living, design systems, and creative clarity.",
    ctaLabel: "Read the latest issue",
    url: "https://example.com/journal",
    accent: "blush", // blush | lavender | sage | peach | butter
  },

  // 4. LINK SECTIONS
  // Each section can have a title and a list of links.
  // Available accent colours: "blush", "lavender", "sage", "peach", "butter"
  // Available icons: "sparkles", "globe", "book", "camera", "music", "heart", "mail", "bag", "play", "arrow"
  sections: [
    {
      title: "Featured Links",
      links: [
        {
          title: "Portfolio & Selected Work",
          subtitle: "Brand identity, editorial & web experiences",
          url: "https://example.com/portfolio",
          tag: "2026",
          accent: "lavender",
          icon: "sparkles",
        },
        {
          title: "Shop Digital Templates",
          subtitle: "Minimal Notion planners & moodboard kits",
          url: "https://example.com/shop",
          tag: "New",
          accent: "peach",
          icon: "bag",
        },
        {
          title: "Visual Diary & Moodboards",
          subtitle: "Curated colour studies and typography finds",
          url: "https://example.com/diary",
          tag: "",
          accent: "sage",
          icon: "camera",
        },
        {
          title: "Listen: Slow Morning Playlist",
          subtitle: "Soft acoustic & ambient tracks for deep focus",
          url: "https://example.com/playlist",
          tag: "",
          accent: "butter",
          icon: "music",
        },
      ],
    },
    {
      title: "Connect & Collaborate",
      links: [
        {
          title: "Book a 1:1 Creative Chat",
          subtitle: "30-min discovery call for design & brand projects",
          url: "https://example.com/book",
          tag: "Open",
          accent: "blush",
          icon: "heart",
        },
        {
          title: "Read My Essays",
          subtitle: "Long-form thoughts on calm technology",
          url: "https://example.com/essays",
          tag: "",
          accent: "lavender",
          icon: "book",
        },
        {
          title: "Say Hello via Email",
          subtitle: "hello@srashti.example.com",
          url: "mailto:hello@srashti.example.com",
          tag: "",
          accent: "sage",
          icon: "mail",
        },
      ],
    },
  ],

  // 5. SOCIAL ICON ROW
  // Supported platforms: "instagram", "youtube", "tiktok", "x", "linkedin", "pinterest", "spotify", "github"
  socials: [
    { platform: "instagram", label: "Instagram", url: "https://instagram.com" },
    { platform: "pinterest", label: "Pinterest", url: "https://pinterest.com" },
    { platform: "youtube", label: "YouTube", url: "https://youtube.com" },
    { platform: "spotify", label: "Spotify", url: "https://spotify.com" },
    { platform: "linkedin", label: "LinkedIn", url: "https://linkedin.com" },
  ],

  // 6. FOOTER
  footer: {
    note: "Crafted with care",
    showShareButton: true,
    shareLabel: "Share this page",
    copiedLabel: "Link copied!",
  },
};
