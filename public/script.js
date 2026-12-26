const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
document.documentElement.classList.add("js");

const theme = $("#theme");
const themes = [...theme.options].map(option => option.value);
function setTheme(name) {
  if (!themes.includes(name)) return;
  document.documentElement.dataset.theme = theme.value = name;
  for (const button of all(".swatches button")) {
    button.setAttribute("aria-pressed", button.dataset.theme === name);
  }
  try { localStorage.setItem("theme", name); } catch {}
}
let initialTheme;
try { initialTheme = localStorage.getItem("theme"); } catch {}
setTheme(themes.includes(initialTheme) ? initialTheme : "graphite");
theme.onchange = () => setTheme(theme.value);
for (const button of all(".swatches button")) button.onclick = () => setTheme(button.dataset.theme);
$("#menu").onclick = event => {
  const menu = event.currentTarget;
  menu.setAttribute("aria-expanded", menu.getAttribute("aria-expanded") !== "true");
};
if ($("#missing")) $("#missing").textContent = location.pathname.slice(0, 160);
const layers = all(".lab details");

// Page transitions: the server drawing and the chosen blog title travel between pages.
// Only what is on screen takes part, so nothing flies in from outside the window.
function pairUp(other) {
  const visible = node => {
    const box = node.getBoundingClientRect();
    return box.bottom > 0 && box.top < innerHeight;
  };
  for (const node of all(".rack")) node.style.viewTransitionName = visible(node) ? "server" : "none";
  for (const node of all("h1:has(+article)")) node.style.viewTransitionName = visible(node) ? "title" : "none";
  for (const row of all('.row[href*="/"]')) {
    const match = row.pathname.startsWith("/blog/") && row.href === other;
    row.firstElementChild.style.viewTransitionName = match && visible(row) ? "title" : "none";
  }
}
// The no-referrer policy hides the previous URL from the browser's API, so leave a note for the next page.
window.addEventListener("pageswap", event => {
  if (!event.viewTransition) return;
  try { sessionStorage.setItem("from", location.origin + location.pathname); } catch {}
  pairUp(event.activation?.entry?.url);
});
window.addEventListener("pagereveal", event => {
  if (!event.viewTransition) return;
  let from;
  try { from = sessionStorage.getItem("from"); } catch {}
  pairUp(from);
});

all(".lab .unit").reverse().forEach((unit, index) => {
  unit.onclick = () => {
    layers[index].open = true;
    layers[index].scrollIntoView({block:"nearest"});
  };
});
if ($("#copy")) $("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($('a[href^="mailto:"]').textContent);
    $("#copy").textContent = "Email copied";
  } catch {
    $("#copy").textContent = "Select the email above to copy it manually";
  }
};

const search = $("#q");
const directories = all("#results section");
for (const section of directories) {
  const button = document.createElement("button");
  button.textContent = section.id;
  $(".filters").append(button);
}
const compact = text => text.replace(/[.\s_-]/g, "");
const rows = all("#results .row").map(link => ({
  link, fields: [...link.children].map(node => [node, node.textContent]),
  index: [link.parentElement.id, link.href, link.innerText, compact(link.querySelector("strong").textContent)].join(" ").toLowerCase()
}));
let group = "all";
function filter() {
  for (const button of all(".filters button")) {
    button.setAttribute("aria-pressed", button.textContent === group);
    button.classList.toggle("active", button.textContent === group);
  }
  if (!search) return;
  const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const {link, fields, index} of rows) {
    link.hidden = (group !== "all" && group !== link.parentElement.id) || !terms.every(term => index.includes(term));
    if (link.hidden) continue;
    count++;
    for (const [node, text] of fields) {
      const lower = text.toLowerCase();
      const parts = [];
      let offset = 0;
      for (let i = 0; i < lower.length; i++) {
        const term = terms.find(word => lower.startsWith(word, i));
        if (!term) continue;
        const mark = document.createElement("mark");
        mark.textContent = text.slice(i, i + term.length);
        parts.push(text.slice(offset, i), mark);
        offset = i + term.length;
        i = offset - 1;
      }
      node.replaceChildren(...parts, text.slice(offset));
    }
  }
  for (const section of directories) section.hidden = !section.querySelector(".row:not([hidden])");
  $("#matches").textContent = count ? `${count} resource${count === 1 ? "" : "s"}` : "No matches. Try another term or select all directories.";
  const url = new URL(location.href);
  for (const [key, value] of [["q", search.value], ["group", group === "all" ? "" : group]]) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history.replaceState(null, "", url);
}
if (search) {
  const params = new URLSearchParams(location.search);
  search.value = (params.get("q") || "").slice(0, 100);
  if (directories.some(section => section.id === params.get("group"))) group = params.get("group");
  search.oninput = filter;
  search.form.onsubmit = event => {
    event.preventDefault();
    filter();
    $("#results .row:not([hidden])")?.focus();
  };
}
for (const button of all(".filters button")) button.onclick = () => {
  group = button.textContent;
  filter();
  if ($(".directory").getBoundingClientRect().top < 0) $(".directory").scrollIntoView();
};
filter();

// The prompt only dispatches fixed site actions. Never interpret the input as code,
// a URL, a selector, markup, a filesystem path or a regular expression.
const routes = new Map(Object.entries({
  "~": "/", lab: "/lab/", experience: "/experience/", blog: "/blog/",
  resources: "/resources/", resume: "/resume/", contact: "/contact/",
  projects: "/#projects", about: "/#about", "blog/segmentation": "/blog/segmentation/",
  "blog/rebuild": "/blog/rebuild/", "blog/memory": "/blog/memory/",
  "projects/proxmox-home-lab": "/lab/", "projects/web-application-security-lab": "/lab/#flask",
  "projects/racing-sim-rig": "/projects/racing-sim-rig/"
}));
const cmd = $("#cmd"), panel = $("#panel"), output = $("#output"), toggle = $("#toggle");
const mobile = matchMedia("(max-width:780px)");
const log = [];
let cursor = 0;
function cwd() {
  if (location.pathname === "/" && location.hash === "#projects") return "projects";
  return location.pathname.split("/").filter(Boolean).join("/");
}
function updatePath() {
  $("#cwd").textContent = ":~" + (cwd() ? "/" + cwd() : "");
}
updatePath();
window.addEventListener("hashchange", updatePath);
function openPanel(open) {
  panel.hidden = !open;
  toggle.setAttribute("aria-expanded", open);
}
function show(text) {
  output.textContent = text;
  openPanel(true);
  output.scrollTop = output.scrollHeight;
}
function go(key) {
  if (!routes.has(key)) return show("Unknown directory. Try ls or tree.");
  openPanel(false);
  location.assign(routes.get(key));
}
const listing = [...routes.keys()].slice(1);
const shortcuts = new Map([
  ["cat resume.pdf", "resume"], ["cat resume", "resume"], ["ping me", "contact"],
  ["fastfetch", "about"], ["neofetch", "about"], ["whoami", "about"],
  ["ls blog", "blog"], ["ls resources", "resources"]
]);
function run(input) {
  completion = null;
  const line = input.trim().slice(0,120);
  cmd.value = "";
  if (!line) return;
  log.push(line);
  if (log.length > 30) log.shift();
  cursor = log.length;
  if (shortcuts.has(line)) return go(shortcuts.get(line));
  switch (line) {
    case "help": return show(`ls · tree · cd <directory> · cd .. · cd ~
whoami · fastfetch · cat resume.pdf · wget resume.pdf · ping me
grep <term> · theme list · theme <name> · man parker
history · clear · Tab cycles matches · Shift+Tab leaves the prompt · Esc closes`);
    case "ls": case "ls -la": {
      const children = listing.filter(k => k.startsWith(cwd() + "/"));
      return show((children.length ? children : listing.filter(k => !k.includes("/"))).join("/  ") + "/");
    }
    case "tree": return show("~/\n" + listing.map(k => "  " + k + "/").join("\n"));
    case "history": return show(log.join("\n"));
    case "clear": output.textContent = ""; return openPanel(false);
    case "wget resume.pdf": {
      const link = document.createElement("a");
      link.href = "/resume.pdf";
      link.download = "resume.pdf";
      link.click();
      return;
    }
    case "man parker": return show("PARKER(1)\nComputer science student at Tennessee Tech.\nMaintains a Proxmox lab, mentors CyberEagles and stewards sim races.\nSee also: fastfetch, cd lab, ping me");
    case "vim": return show("Type :q to escape.");
    case ":q": return openPanel(false);
    case "rm -rf /": return show("Nice try. No filesystem here.");
  }
  const [verb, ...args] = line.split(/\s+/);
  const arg = args.join(" ");
  if (verb === "sudo") return show("No sudoers on this site.");
  if (verb === "theme") {
    if (themes.includes(arg)) setTheme(arg);
    return show(themes.map(t => (t === theme.value ? "* " : "  ") + t).join("\n"));
  }
  if (verb === "cd") {
    if (arg === "..") return go(cwd().split("/").slice(0,-1).join("/") || "~");
    const key = arg.replace(/^~?\//, "").replace(/\/$/, "") || "~";
    return go(routes.has(key) ? key : `${cwd()}/${key}`);
  }
  if (verb === "grep") {
    const q = arg.slice(0,100);
    if (!search) return location.assign("/resources/?" + new URLSearchParams({q}));
    search.value = q;
    group = "all";
    filter();
    openPanel(false);
    search.focus();
    return;
  }
  show("Command not found. Type help for available commands.");
}
$("#terminal").hidden = $("#prompt").hidden = false;
toggle.onclick = () => openPanel(panel.hidden);
$("#focus").onclick = () => { openPanel(true); cmd.focus(); };
cmd.onfocus = () => openPanel(true);
$("#prompt").onsubmit = e => { e.preventDefault(); run(cmd.value); };
for (const button of all("#shortcuts button")) button.onclick = () => run(button.textContent);
const commands = [
  "cd ", "cat resume.pdf", "ls", "ls blog", "ls resources", "ls -la",
  "help", "history", "fastfetch", "whoami", "wget resume.pdf", "ping me",
  "grep ", "theme ", "tree", "man parker", "clear"
];
function suggestions(line) {
  if (line.startsWith("cd ")) {
    const prefix = line.slice(3).match(/^(~\/|\/)/)?.[0] || "";
    const local = prefix ? [] : listing.filter(k => k.startsWith(cwd() + "/"))
      .map(k => k.slice(cwd().length + 1));
    const paths = [...local, ...listing, "~", ".."];
    return paths.map(path => "cd " + prefix + path).filter(path => path.startsWith(line));
  }
  if (line.startsWith("theme ")) {
    return ["list", ...themes].map(name => "theme " + name).filter(item => item.startsWith(line));
  }
  return commands.filter(command => command.startsWith(line));
}
let completion = null;
cmd.oninput = cmd.onblur = () => { completion = null; };
cmd.onkeydown = e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
    completion = null;
    e.preventDefault();
    cursor = Math.max(0, Math.min(log.length, cursor + (e.key === "ArrowUp" ? -1 : 1)));
    cmd.value = log[cursor] || "";
  }
  if (e.key === "Tab" && !e.shiftKey && cmd.value.trim()) {
    e.preventDefault();
    const matches = completion || suggestions(cmd.value.trimStart());
    if (!matches.length) return show("No matches. Type help for commands.");
    cmd.value = matches.shift();
    cmd.setSelectionRange(cmd.value.length, cmd.value.length);
    if (matches.length) {
      matches.push(cmd.value);
      completion = matches;
      show(`Tab to cycle: ${[cmd.value, ...matches.slice(0, -1)].join("  ·  ")}`);
    } else {
      completion = null;
      output.textContent = "";
    }
  }
};
document.addEventListener("keydown", e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  if (e.key === "Escape") {
    if (search && e.target === search) {
      search.value = "";
      filter();
    } else {
      openPanel(false);
      if (mobile.matches && $("#terminal").contains(e.target)) toggle.focus();
      else if (e.target === cmd) cmd.blur();
      $("#menu").setAttribute("aria-expanded", "false");
    }
  }
  if (e.key === "/" && !e.target.matches("input,select,textarea")) {
    e.preventDefault();
    if (!search) openPanel(true);
    (search || cmd).focus();
  }
});
document.addEventListener("pointerdown", e => {
  if (!$("#terminal").contains(e.target)) openPanel(false);
});
