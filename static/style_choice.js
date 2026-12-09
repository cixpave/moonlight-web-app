// One-time prompt shown after login: pick the new minimal style or the classic one.
// The choice is saved into mlSettings.pageStyle (same place the Settings page uses),
// so it can be changed again later under Settings -> Style.
import { setStyle } from "./styles/index.js";

export const STYLE_CHOSEN_KEY = "mlStyleChosen";

function saveStyle(style) {
    let settings = {};
    try {
        settings = JSON.parse(localStorage.getItem("mlSettings") || "{}") || {};
    } catch (_e) {
        settings = {};
    }
    settings.pageStyle = style;
    localStorage.setItem("mlSettings", JSON.stringify(settings));
    localStorage.setItem(STYLE_CHOSEN_KEY, "1");
}

export function askStyleChoice() {
    try {
        if (localStorage.getItem(STYLE_CHOSEN_KEY)) {
            return Promise.resolve();
        }
    } catch (_e) {
        return Promise.resolve();
    }

    return new Promise(resolve => {
        const overlay = document.createElement("div");
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-label", "Choose a style");
        overlay.style.cssText = [
            "position:fixed", "inset:0", "z-index:99999", "background:#000",
            "display:flex", "align-items:center", "justify-content:center", "padding:24px",
            "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
            "color:#ededed", "text-shadow:none", "box-sizing:border-box", "overflow:auto"
        ].join(";");

        overlay.innerHTML = `
            <div style="width:min(560px,100%);text-align:center">
                <h2 style="margin:0 0 8px;font-size:1.6rem;font-weight:300;letter-spacing:.01em;color:#fff;text-shadow:none;border:none;text-transform:none">Choose a style</h2>
                <p style="margin:0 0 32px;font-size:.85rem;color:#8b8b8b">You can change this any time in Settings → Style.</p>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">
                    <button type="button" data-style="minimal" style="all:unset;cursor:pointer;display:block;border:1px solid #2a2a2a;border-radius:14px;padding:14px;background:#0a0a0a;text-align:left">
                        <div style="height:110px;border-radius:8px;background:#000;border:1px solid #1f1f1f;padding:10px;box-sizing:border-box">
                            <div style="height:8px;width:40%;background:#2a2a2a;border-radius:4px;margin-bottom:12px"></div>
                            <div style="display:flex;gap:8px">
                                <div style="flex:1;height:58px;border-radius:6px;background:#111;border:1px solid #1f1f1f"></div>
                                <div style="flex:1;height:58px;border-radius:6px;background:#111;border:1px solid #1f1f1f"></div>
                            </div>
                        </div>
                        <div style="margin-top:12px;font-weight:500;color:#fff">New</div>
                        <div style="font-size:.8rem;color:#8b8b8b">Black, clean, minimal</div>
                    </button>
                    <button type="button" data-style="standard" style="all:unset;cursor:pointer;display:block;border:1px solid #2a2a2a;border-radius:14px;padding:14px;background:#0a0a0a;text-align:left">
                        <div style="height:110px;border-radius:8px;background:linear-gradient(135deg,#000f1f,#001a2e,#000d18);border:1px solid #00a3cc;padding:10px;box-sizing:border-box">
                            <div style="height:8px;width:40%;background:#00a3cc;border-radius:4px;margin-bottom:12px"></div>
                            <div style="display:flex;gap:8px">
                                <div style="flex:1;height:58px;border-radius:6px;background:rgba(0,30,50,.6);border:1px solid #00d4ff;box-shadow:0 0 10px rgba(0,212,255,.35)"></div>
                                <div style="flex:1;height:58px;border-radius:6px;background:rgba(0,30,50,.6);border:1px solid #00d4ff;box-shadow:0 0 10px rgba(0,212,255,.35)"></div>
                            </div>
                        </div>
                        <div style="margin-top:12px;font-weight:500;color:#fff">Classic</div>
                        <div style="font-size:.8rem;color:#8b8b8b">The original blue look</div>
                    </button>
                </div>
            </div>`;

        const buttons = overlay.querySelectorAll("button[data-style]");
        buttons.forEach(button => {
            button.addEventListener("mouseenter", () => { button.style.borderColor = "#6a6a6a"; });
            button.addEventListener("mouseleave", () => { button.style.borderColor = "#2a2a2a"; });
            button.addEventListener("focus", () => { button.style.borderColor = "#fff"; });
            button.addEventListener("blur", () => { button.style.borderColor = "#2a2a2a"; });
            button.addEventListener("click", () => {
                const style = button.dataset.style;
                saveStyle(style);
                setStyle(style);
                overlay.remove();
                resolve();
            });
        });

        document.body.appendChild(overlay);
        buttons[0].focus();
    });
}
