// Marketplace screenshots via CDP (headless Chrome, no deps).
// Captures storefront, sign-in, seller dashboard and admin console into
// docs/assets/screenshots/.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdir, writeFile } from "node:fs/promises";

const BASE = "http://127.0.0.1:5174/";
const CDP = 9373;
const OUT = "/Users/aashishjha/Desktop/Euron-code-projects/marketplace/docs/assets/screenshots/";
await mkdir(OUT, { recursive: true });

const BIN = "/Users/aashishjha/Library/Caches/ms-playwright/chromium-1260/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const chrome = spawn(BIN, [
  `--remote-debugging-port=${CDP}`,
  `--user-data-dir=/tmp/mkt-shots-${Date.now()}`,
  "--no-first-run", "--headless=new", "--force-color-profile=srgb",
  "--window-size=1280,900", BASE,
], { stdio: "ignore" });

let page;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    page = list.find((t) => t.type === "page");
    if (page) break;
  } catch {}
  await sleep(250);
}
if (!page) { console.error("no page target"); chrome.kill(); process.exit(1); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const mid = ++id;
  pending.set(mid, resolve);
  ws.send(JSON.stringify({ id: mid, method, params }));
});
await send("Page.enable");
await send("Runtime.enable");
const ev = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
};
const shot = async (name) => {
  const r = await send("Page.captureScreenshot", { format: "png" });
  await writeFile(OUT + name, Buffer.from(r.result.data, "base64"));
  console.log("saved", name);
};
const clickText = async (text, tag = "button") => ev(`
  (() => { const el = [...document.querySelectorAll('${tag}')].find(e => e.textContent.trim() === ${JSON.stringify(text)});
    if (!el) return 'missing: ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`);
const fill = async (selector, value) => ev(`
  (() => { const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return 'missing input ' + ${JSON.stringify(selector)};
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true })); return 'ok'; })()`);

await sleep(1500);
// React cold-mount in headless Chrome can take ~8s; poll up to 60s.
let mounted = false;
for (let i = 0; i < 240; i++) {
  const ready = await ev(`document.readyState === 'complete' && [...document.querySelectorAll('button')].some(e => e.textContent.trim() === 'Sign in')`);
  if (ready) { mounted = true; break; }
  await sleep(250);
}
if (!mounted) { console.error("storefront never mounted"); chrome.kill(); process.exit(1); }
await shot("01-storefront.png");

// Sign in page
console.log("click Sign in ->", await clickText("Sign in"));
await sleep(1500);
console.log("has form?", await ev(`!!document.querySelector('form')`));
await shot("02-sign-in.png");

// Log in as seller1
console.log("fill email ->", await fill("input[type='email']", "seller1@demo.test"));
console.log("fill password ->", await fill("input[type='password']", "password123"));
await ev(`document.querySelector("input[type='password']").dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true})); document.querySelector('form').requestSubmit(); 'ok'`);
await sleep(1500);
console.log("after login url state:", await ev("document.body.innerText.slice(0, 120)"));
await clickText("Sell");
await sleep(1500);
await shot("03-seller-dashboard.png");

// Log out, then admin
await clickText("Sign out");
await sleep(800);
await clickText("Sign in");
await sleep(600);
await fill("input[type='email']", "admin@demo.test");
await fill("input[type='password']", "admin1234");
await ev(`document.querySelector('form').requestSubmit(); 'ok'`);
await sleep(1500);
await clickText("Admin");
await sleep(1200);
await shot("04-admin-console.png");

ws.close();
chrome.kill();
