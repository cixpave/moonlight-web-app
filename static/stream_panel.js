// Decorates the stream page's slide-out panel: full-height shell with a clock, session info,
// and a power button (opens the Axon Remote page on cixclaw, which stops Apollo + Moonlight Web).
// Also dims the stream while the panel is open. The original sidebar logic is untouched:
// #sidebar-parent is only moved inside a wrapper, and the open/close button still toggles it.

import { makeCarousel } from "./carousel.js";

const POWER_URL = "https://cixclaw.tailcf560d.ts.net/remote/power";

const root = document.getElementById("sidebar-root");
const background = root ? root.querySelector(".sidebar-background") : null;
const parent = document.getElementById("sidebar-parent");
const toggleButton = document.getElementById("sidebar-button");

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}

function pad(n) {
    return String(n).padStart(2, "0");
}

// Only with the new "minimal" style; the classic stylesheets don't know these elements.
const styleLink = document.getElementById("style");
const minimalStyle = !!styleLink && /\/styles\/minimal\.css$/.test(styleLink.href);

if (minimalStyle && root && background && parent) {
    // ---------- shell ----------
    const shell = el("div", "panel-shell");
    background.insertBefore(shell, parent);

    // header: clock + date on the left, power icon on the right
    const header = el("div", "panel-header");
    const clockBox = el("div", "panel-clockbox");
    const clock = el("div", "panel-clock");
    const date = el("div", "panel-date");
    clockBox.append(clock, date);
    const power = el("button", "panel-power");
    power.type = "button";
    power.title = "Turn off streaming (Apollo & Moonlight Web). The PC stays on.";
    power.setAttribute("aria-label", "Turn off streaming");
    power.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/></svg>';
    header.append(clockBox, power);

    // compact confirm strip under the header
    const confirmBox = el("div", "panel-confirm");
    confirmBox.hidden = true;
    const confirmText = el("div", "panel-confirm-text", "Turn off Apollo & Moonlight Web? The PC stays on.");
    const confirmRow = el("div", "panel-confirm-row");
    const confirmNo = el("button", "panel-confirm-no", "Cancel");
    const confirmYes = el("button", "panel-confirm-yes", "Turn off");
    confirmYes.type = confirmNo.type = "button";
    confirmRow.append(confirmNo, confirmYes);
    confirmBox.append(confirmText, confirmRow);

    // info tiles
    const info = el("div", "panel-info");
    function tile(label) {
        const t = el("div", "panel-tile");
        const v = el("div", "panel-tile-value", "—");
        t.append(el("div", "panel-tile-label", label), v);
        info.appendChild(t);
        return v;
    }
    const pingValue = tile("Ping");
    const fpsValue = tile("Frame rate");
    const resValue = tile("Resolution");
    const sessionValue = tile("Session");
    const batteryValue = tile("Battery");
    const batteryTile = batteryValue.parentElement;

    const controlsLabel = el("div", "panel-section-label", "Controls");

    shell.append(header, confirmBox, info, controlsLabel, parent);

    power.addEventListener("click", () => {
        const opening = confirmBox.hidden;
        confirmBox.hidden = !opening;
        power.classList.toggle("active", opening);
    });
    confirmNo.addEventListener("click", () => {
        confirmBox.hidden = true;
        power.classList.remove("active");
    });
    confirmYes.addEventListener("click", () => {
        const w = Math.min(420, screen.availWidth), h = Math.min(600, screen.availHeight);
        const left = Math.max(0, (screen.availWidth - w) / 2), top = Math.max(0, (screen.availHeight - h) / 2);
        const win = window.open(POWER_URL, "axon-power", `popup=yes,width=${w},height=${h},left=${left},top=${top}`);
        if (!win) {
            window.open(POWER_URL, "_blank");
        }
        confirmNo.click();
    });

    // ---------- clock / info ----------
    const started = Date.now();
    function tick() {
        const now = new Date();
        clock.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
        date.textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

        const s = Math.floor((Date.now() - started) / 1000);
        sessionValue.textContent = `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;

        const video = document.querySelector("video.video-stream, canvas.video-stream");
        if (video) {
            const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height;
            resValue.textContent = vw && vh ? `${vw}×${vh}` : "—";
        }
    }
    tick();
    setInterval(tick, 1000);

    // frame rate measured from the video element when possible
    let frames = 0, lastFpsAt = performance.now();
    function countFrames() {
        const video = document.querySelector("video.video-stream");
        if (video && "requestVideoFrameCallback" in video) {
            const onFrame = () => { frames++; video.requestVideoFrameCallback(onFrame); };
            video.requestVideoFrameCallback(onFrame);
            setInterval(() => {
                const now = performance.now();
                fpsValue.textContent = `${Math.round(frames * 1000 / (now - lastFpsAt))} fps`;
                frames = 0; lastFpsAt = now;
            }, 1000);
            return true;
        }
        return false;
    }
    const fpsWait = setInterval(() => { if (countFrames()) clearInterval(fpsWait); }, 1000);
    setTimeout(() => clearInterval(fpsWait), 60000);

    if (navigator.getBattery) {
        navigator.getBattery().then(b => {
            const show = () => { batteryValue.textContent = `${Math.round(b.level * 100)}%${b.charging ? " ⚡" : ""}`; };
            show();
            b.addEventListener("levelchange", show);
            b.addEventListener("chargingchange", show);
        }).catch(() => { batteryTile.hidden = true; });
    } else {
        batteryTile.hidden = true;
    }

    // ---------- ping (only measured while the panel is open) ----------
    // WebRTC: round trip of the connection in use; otherwise the time for a tiny request to this PC.
    async function measurePing() {
        const stream = window.app && window.app.getStream ? window.app.getStream() : null;
        const peer = stream && stream.transport && stream.transport.peer;
        if (peer && peer.getStats) {
            const report = await peer.getStats();
            let pairId = null;
            report.forEach(r => { if (r.type === "transport" && r.selectedCandidatePairId) pairId = r.selectedCandidatePairId; });
            let rtt = null;
            report.forEach(r => {
                if (r.type !== "candidate-pair" || r.currentRoundTripTime == null) return;
                if (pairId ? r.id === pairId : (r.nominated && r.state === "succeeded")) rtt = r.currentRoundTripTime * 1000;
            });
            if (rtt != null) return rtt;
        }
        const t0 = performance.now();
        await fetch("manifest.json?ping=" + Date.now(), { cache: "no-store" });
        return performance.now() - t0;
    }
    let pingTimer = null;
    async function pingOnce() {
        try {
            const ms = Math.round(await measurePing());
            pingValue.textContent = ms + " ms";
            pingValue.dataset.level = ms < 40 ? "good" : ms < 90 ? "ok" : "bad";
        } catch (_e) {
            pingValue.textContent = "—";
            delete pingValue.dataset.level;
        }
    }
    function setPinging(on) {
        if (on && !pingTimer) {
            pingOnce();
            pingTimer = setInterval(pingOnce, 2000);
        } else if (!on && pingTimer) {
            clearInterval(pingTimer);
            pingTimer = null;
        }
    }

    // ---------- carousels ----------
    // Mouse / Touch mode in the panel: one choice at a time, swipe or tap the arrows
    function enhancePanelSelects() {
        parent.querySelectorAll(".sidebar-stream > div select").forEach(sel => makeCarousel(sel, { variant: "single" }));
    }
    enhancePanelSelects();
    new MutationObserver(enhancePanelSelects).observe(parent, { childList: true, subtree: true });
    // Send Keycode: the key list becomes a strip of keys, the text box filters it
    const modalParent = document.getElementById("modal-parent");
    if (modalParent) {
        new MutationObserver(() => {
            const input = modalParent.querySelector("#winKeycode");
            if (input && !input.dataset.carousel) {
                makeCarousel(input, { variant: "strip", search: true });
                input.closest("form") && input.closest("form").classList.add("keycode-form");
            }
        }).observe(modalParent, { childList: true, subtree: true });
    }

    // ---------- dim the stream while open ----------
    const dim = el("div", "panel-dim");
    // keep clicks on the dim layer away from the stream's input handlers; clicking it closes the panel
    for (const type of ["mousedown", "mouseup", "mousemove", "pointerdown", "pointerup", "pointermove", "touchstart", "touchend", "touchmove", "wheel", "contextmenu"]) {
        dim.addEventListener(type, e => { e.stopPropagation(); if (type === "contextmenu" || type === "wheel") e.preventDefault(); }, { passive: false });
    }
    dim.addEventListener("click", e => {
        e.stopPropagation();
        if (root.classList.contains("sidebar-show") && toggleButton) toggleButton.click();
    });

    function syncDim() {
        const open = root.classList.contains("sidebar-show") && root.style.visibility !== "hidden";
        document.body.classList.toggle("panel-open", open);
        setPinging(open);
        // the dim layer only exists in the page while it's actually shown
        if (open) {
            if (!dim.isConnected) document.body.appendChild(dim);
        } else if (dim.isConnected) {
            dim.remove();
        }
        if (!open) confirmNo.click();
    }
    new MutationObserver(syncDim).observe(root, { attributes: true, attributeFilter: ["class", "style"] });
    syncDim();
}
