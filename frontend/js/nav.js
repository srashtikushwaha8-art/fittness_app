const destinations = [
  { id: "dashboard", label: "Home", path: "dashboard.html", icon: "home" },
  { id: "nutrition", label: "Nutrition", path: "nutrition.html", icon: "nutrition" },
  { id: "fitness", label: "Fitness", path: "fitness.html", icon: "fitness" },
  { id: "exercise", label: "Coach", path: "exercise.html", icon: "coach" },
  { id: "progress", label: "Progress", path: "progress.html", icon: "progress" },
];

const iconPaths = {
  home: ["M3 10.5 12 3l9 7.5", "M5.5 9v11h13V9", "M9 20v-6h6v6"],
  nutrition: ["M12 3c-4 0-7 4-7 9a8 8 0 0 0 14 5", "M12 3c0 5-2 8-6 10", "M12 3c4 0 7 4 7 9"],
  fitness: ["M4 9v6", "M8 6v12", "M16 6v12", "M20 9v6", "M8 12h8"],
  coach: ["M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", "M5 21v-2a7 7 0 0 1 14 0v2", "M8 12h8"],
  progress: ["M4 19V5", "M4 19h17", "m7 15 4-4 3 2 6-7", "m16 6 4 0 0 4"],
  profile: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M4 21a8 8 0 0 1 16 0"],
};

function makeIcon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "22");
  svg.setAttribute("height", "22");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of iconPaths[name]) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

function currentPage() {
  const file = window.location.pathname.split("/").pop();
  if (file === "preview.html" || !file) return "dashboard";
  return destinations.find((item) => item.path === file)?.id;
}

function makeLink(item, active, className = "") {
  const link = document.createElement("a");
  link.className = className;
  link.href = item.path;
  link.setAttribute("aria-label", item.label);
  if (active) link.setAttribute("aria-current", "page");
  link.append(makeIcon(item.icon));
  const label = document.createElement("span");
  label.textContent = item.label;
  link.append(label);
  return link;
}

function renderNavigation() {
  const activeId = currentPage();
  const headerHost = document.getElementById("site-header");
  const footerHost = document.getElementById("site-footer");
  if (!headerHost || !footerHost) return;

  const skip = document.createElement("a");
  skip.className = "skip-link";
  skip.href = "#main-content";
  skip.textContent = "Skip to content";

  const header = document.createElement("header");
  header.className = "site-header";
  const brand = document.createElement("a");
  brand.className = "site-brand";
  brand.href = "dashboard.html";
  brand.textContent = "FitWise";
  const desktopNav = document.createElement("nav");
  desktopNav.className = "desktop-nav";
  desktopNav.setAttribute("aria-label", "Main navigation");
  for (const item of destinations) desktopNav.append(makeLink(item, item.id === activeId));
  const profile = document.createElement("a");
  profile.className = "profile-link";
  profile.href = "dashboard.html";
  profile.setAttribute("aria-label", "Profile");
  profile.append(makeIcon("profile"));
  header.append(brand, desktopNav, profile);
  headerHost.append(skip, header);

  const mobileNav = document.createElement("nav");
  mobileNav.className = "mobile-tabs";
  mobileNav.setAttribute("aria-label", "Main navigation");
  for (const item of destinations) mobileNav.append(makeLink(item, item.id === activeId, "mobile-tab"));
  headerHost.append(mobileNav);

  const footer = document.createElement("footer");
  footer.className = "site-footer";
  const disclaimer = document.createElement("p");
  disclaimer.textContent = "FitWise provides general wellness and fitness information and does not replace professional medical advice, diagnosis, or treatment.";
  footer.append(disclaimer);
  footerHost.append(footer);
}

renderNavigation();
