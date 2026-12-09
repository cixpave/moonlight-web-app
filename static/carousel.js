// Turns a <select> (or a searchable datalist input) into a swipeable carousel.
// The original control stays in the page (hidden) and is still what the app reads:
// picking an item sets its value and fires the same "change"/"input" event the app listens to.

const CHEVRON_LEFT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const CHEVRON_RIGHT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

function makeButton(cls, html, label) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.innerHTML = html;
    b.setAttribute("aria-label", label);
    return b;
}

/**
 * @param {HTMLElement} control  a <select>, or an <input list="..."> with a <datalist>
 * @param {{ variant?: "single" | "strip", search?: boolean }} opts
 */
export function makeCarousel(control, opts = {}) {
    if (!control || control.dataset.carousel) {
        return null;
    }
    control.dataset.carousel = "1";
    const variant = opts.variant || "strip";
    const isSelect = control.tagName === "SELECT";
    let datalist = null;
    if (!isSelect) {
        datalist = document.getElementById(control.getAttribute("list") || "");
        if (!datalist) {
            return null;
        }
    }

    // ---- read options from the original control ----
    function readOptions() {
        const source = isSelect ? control.options : datalist.options;
        return Array.from(source).map(o => ({
            // select: option.value is the value; datalist: the input holds the option *name*
            value: isSelect ? o.value : o.value,
            label: (isSelect ? o.textContent : (o.textContent || o.value)) || o.value,
            disabled: !!o.disabled,
        }));
    }

    function currentValue() {
        return control.value;
    }

    function setValue(v) {
        if (control.value === v) {
            return;
        }
        control.value = v;
        control.dispatchEvent(new Event("input", { bubbles: true }));
        control.dispatchEvent(new Event("change", { bubbles: true }));
    }

    // ---- build ----
    const root = document.createElement("div");
    root.className = `ml-carousel ml-carousel-${variant}`;
    const prev = makeButton("ml-carousel-arrow prev", CHEVRON_LEFT, "Previous");
    const next = makeButton("ml-carousel-arrow next", CHEVRON_RIGHT, "Next");
    const viewport = document.createElement("div");
    viewport.className = "ml-carousel-viewport";
    const track = document.createElement("div");
    track.className = "ml-carousel-track";
    viewport.appendChild(track);
    root.append(prev, viewport, next);

    let search = null;
    if (opts.search && !isSelect) {
        // the original input becomes the search box; it no longer opens the native dropdown
        search = control;
        search.removeAttribute("list");
        search.placeholder = "Search keys";
        search.classList.add("ml-carousel-search");
        search.autocomplete = "off";
        search.spellcheck = false;
    } else {
        control.classList.add("ml-carousel-hidden");
        control.tabIndex = -1;
        control.setAttribute("aria-hidden", "true");
    }
    control.insertAdjacentElement("afterend", root);

    let options = [];
    let chips = [];
    let filter = "";

    function render() {
        options = readOptions();
        track.textContent = "";
        const f = filter.trim().toLowerCase();
        chips = [];
        for (const o of options) {
            if (f && !o.label.toLowerCase().includes(f)) {
                continue;
            }
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "ml-carousel-item";
            chip.textContent = o.label;
            chip.dataset.value = o.value;
            if (o.disabled) {
                chip.disabled = true;
            }
            chip.addEventListener("click", () => select(o.value, true));
            track.appendChild(chip);
            chips.push(chip);
        }
        if (!chips.length) {
            const empty = document.createElement("div");
            empty.className = "ml-carousel-empty";
            empty.textContent = "No matches";
            track.appendChild(empty);
        }
        mark(false);
    }

    function activeIndex() {
        const v = currentValue();
        return chips.findIndex(c => c.dataset.value === v);
    }

    function mark(smooth) {
        const i = activeIndex();
        chips.forEach((c, j) => c.classList.toggle("active", j === i));
        if (i >= 0) {
            center(chips[i], smooth);
        }
        updateArrows();
    }

    // position of an item inside the scrolling strip (offsetLeft would count from the panel)
    function itemLeft(chip) {
        return viewport.scrollLeft + chip.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
    }

    let programmatic = false;
    function center(chip, smooth) {
        const left = itemLeft(chip) - (viewport.clientWidth - chip.offsetWidth) / 2;
        programmatic = true;
        viewport.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
        clearTimeout(center.t);
        center.t = setTimeout(() => { programmatic = false; }, smooth ? 450 : 50);
    }

    function select(value, smooth) {
        setValue(value);
        mark(smooth);
    }

    function step(dir) {
        if (!chips.length) {
            return;
        }
        let i = activeIndex();
        if (i < 0) {
            i = dir > 0 ? -1 : chips.length;
        }
        for (let j = i + dir; j >= 0 && j < chips.length; j += dir) {
            if (!chips[j].disabled) {
                select(chips[j].dataset.value, true);
                return;
            }
        }
    }

    function updateArrows() {
        const i = activeIndex();
        const enabled = chips.filter(c => !c.disabled);
        const first = enabled[0], last = enabled[enabled.length - 1];
        prev.disabled = !chips.length || (i >= 0 && chips[i] === first);
        next.disabled = !chips.length || (i >= 0 && chips[i] === last);
    }

    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));

    // swiping: whichever item ends up in the middle becomes the choice (single variant only;
    // in the strip you tap the one you want, so scrolling through a long list doesn't pick keys)
    if (variant === "single") {
        let scrollTimer = null;
        const settle = () => {
            if (programmatic || !chips.length) {
                return;
            }
            const mid = viewport.scrollLeft + viewport.clientWidth / 2;
            let best = null, bestDist = Infinity;
            for (const c of chips) {
                if (c.disabled) continue;
                const d = Math.abs(itemLeft(c) + c.offsetWidth / 2 - mid);
                if (d < bestDist) { bestDist = d; best = c; }
            }
            if (best && best.dataset.value !== currentValue()) {
                select(best.dataset.value, true);
            } else if (best) {
                mark(true);
            }
        };
        viewport.addEventListener("scroll", () => {
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(settle, 140);
        }, { passive: true });
    }

    // keyboard
    root.addEventListener("keydown", e => {
        if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
        else if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
    });

    // search box filters the strip; typing an exact key name still selects it like before
    if (search) {
        search.addEventListener("input", e => {
            if (!e.isTrusted) {
                return;
            }
            filter = search.value;
            render();
        });
    }

    // stay in sync if the app changes the value or disables options (e.g. touch mode)
    control.addEventListener("change", () => mark(false));
    const watch = new MutationObserver(() => render());
    watch.observe(isSelect ? control : datalist, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled"] });

    render();
    // layout may not be ready on the first frame (e.g. inside a closed panel)
    requestAnimationFrame(() => mark(false));
    if ("ResizeObserver" in window) {
        new ResizeObserver(() => mark(false)).observe(viewport);
    }
    return root;
}
