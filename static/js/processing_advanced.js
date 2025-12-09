
const advSelect = document.getElementById("advancedCategory");
const advParamContainer = document.getElementById("advParamContainer");

// helper to append safely
function safeAppend(el) {
  if (advParamContainer) advParamContainer.appendChild(el);
}

function createSlider(min,max,step,val,label) {
  const wrap = document.createElement("div");
  wrap.className = "mb-2";
  if (label) {
    const lab = document.createElement("label");
    lab.className = "form-label";
    lab.innerText = label;
    wrap.appendChild(lab);
  }
  const range = document.createElement("input");
  range.type = "range";
  range.className = "form-range";
  range.min=min; range.max=max; range.step=step; range.value=val;
  const num = document.createElement("input");
  num.type = "number"; num.className = "form-control mt-1"; num.value = val; num.style.width = "100%";
  range.oninput = ()=> num.value = range.value;
  num.oninput = ()=> {
    let v = Number(num.value); if (isNaN(v)) v=min;
    v = Math.max(min, Math.min(max, v));
    range.value = v; num.value = v;
  };
  wrap.appendChild(range); wrap.appendChild(num);
  return { wrap, range, num };
}

function createSelect(options, value) {
  const sel = document.createElement("select");
  sel.className = "form-select mb-2";
  options.forEach(o => {
    const opt = document.createElement("option");
    opt.value = o.value; opt.innerText = o.label;
    sel.appendChild(opt);
  });
  sel.value = value;
  return sel;
}

// ensure only 1 advanced active at once: call resetAdvancedEffect first
function onAdvancedChange(val) {
  if (typeof window.resetAdvancedEffect === "function") window.resetAdvancedEffect();
  showAdvancedUI(val);
  // activate 'none' if none selected
  if (!val || val === "none") {
    if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("none", {});
  }
}

// show UI for chosen advanced, wiring realtime handlers
function showAdvancedUI(cat) {
  if (!advParamContainer) return;
  advParamContainer.innerHTML = "";
  if (!cat || cat === "none") {
    // clear advanced
    if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("none", {});
    return;
  }

  // GRAYSCALE
  if (cat === "grayscale") {
    const card = document.createElement("div"); card.className = "card p-3";
    card.innerHTML = "<h6>Grayscale</h6>";
    const s = createSlider(0,100,1,100);
    card.appendChild(s.wrap);

    const update = ()=> {
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("grayscale", { level: Number(s.range.value) });
    };
    s.range.addEventListener("input", update);
    update();

    safeAppend(card);
    return;
  }

  // NEGATIVE (no slider) — realtime on selection
  if (cat === "negative") {
    const card = document.createElement("div"); card.className = "card p-3";
    card.innerHTML = "<h6>Negative</h6><small>Realtime</small>";
    if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("negative", {});
    safeAppend(card);
    return;
  }

  // BINARY
  if (cat === "binary") {
    const card = document.createElement("div"); card.className = "card p-3";
    card.innerHTML = "<h6>Binary</h6>";
    const s = createSlider(0,255,1,128);
    card.appendChild(s.wrap);
    const update = ()=> {
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("binary", { threshold: Number(s.range.value) });
    };
    s.range.addEventListener("input", update);
    update();
    safeAppend(card);
    return;
  }

  // RGB
  if (cat === "rgb") {
    const card = document.createElement("div"); card.className = "card p-3";
    card.innerHTML = "<h6>RGB Adjust</h6>";
    const R = createSlider(-100,100,1,0);
    const G = createSlider(-100,100,1,0);
    const B = createSlider(-100,100,1,0);
    card.appendChild(R.wrap); card.appendChild(G.wrap); card.appendChild(B.wrap);

    const update = ()=> {
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("rgb", {
        r: Number(R.range.value), g: Number(G.range.value), b: Number(B.range.value)
      });
    };
    R.range.addEventListener("input", update);
    G.range.addEventListener("input", update);
    B.range.addEventListener("input", update);
    update();
    safeAppend(card);
    return;
  }

  // BLUR (new: method submenu + params)
  if (cat === "blur") {
    const card = document.createElement("div"); card.className = "card p-3";
    card.innerHTML = "<h6>Blur</h6><small>Pilih metode blur di bawah</small>";

    // method select
    const methodSel = createSelect([
      { value: "mosaic", label: "Mosaic (pixelate)" },
      { value: "gaussian", label: "Gaussian" },
      { value: "motion", label: "Motion (directional)" },
      { value: "scale", label: "Fast (scale) - legacy" }
    ], "mosaic");
    card.appendChild(methodSel);

    // common params container
    const params = { method: methodSel.value, size: 8, k: 3, length: 9, angle: 0 };

    // mosaic size
    const mosaicSize = createSlider(2,64,1,8,"Block size (px)");
    card.appendChild(mosaicSize.wrap);

    // gaussian kernel size selector
    const gaussianK = createSelect([{value:3,label:"3x3 (fast)"},{value:7,label:"7x7 (stronger)"}], "3");
    gaussianK.className = "form-select mb-2";
    card.appendChild(gaussianK);

    // motion length & angle sliders
    const motionLen = createSlider(1,80,1,9,"Motion length (px)");
    const motionAngle = createSlider(0,359,1,0,"Motion angle (deg)");
    card.appendChild(motionLen.wrap);
    card.appendChild(motionAngle.wrap);

    // Hide/show controls depending on method
    function refreshUIByMethod(m) {
      params.method = m;
      mosaicSize.wrap.style.display = (m === "mosaic") ? "" : "none";
      gaussianK.style.display = (m === "gaussian") ? "" : "none";
      motionLen.wrap.style.display = (m === "motion") ? "" : "none";
      motionAngle.wrap.style.display = (m === "motion") ? "" : "none";
      // legacy scale uses 'size' slider but we keep mosaicSize UI for that too
      if (m === "scale") mosaicSize.wrap.style.display = "";
    }
    refreshUIByMethod(methodSel.value);

    // wire events
    methodSel.addEventListener("change", ()=> {
      refreshUIByMethod(methodSel.value);
      params.method = methodSel.value;
      // send immediate
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("blur", {
        method: params.method,
        size: Number(mosaicSize.range.value),
        k: Number(gaussianK.value),
        length: Number(motionLen.range.value),
        angle: Number(motionAngle.range.value)
      });
    });

    mosaicSize.range.addEventListener("input", ()=> {
      params.size = Number(mosaicSize.range.value);
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("blur", {
        method: params.method,
        size: params.size,
        k: Number(gaussianK.value),
        length: Number(motionLen.range.value),
        angle: Number(motionAngle.range.value)
      });
    });

    gaussianK.addEventListener("change", ()=> {
      params.k = Number(gaussianK.value);
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("blur", {
        method: params.method,
        size: Number(mosaicSize.range.value),
        k: params.k,
        length: Number(motionLen.range.value),
        angle: Number(motionAngle.range.value)
      });
    });

    motionLen.range.addEventListener("input", ()=> {
      params.length = Number(motionLen.range.value);
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("blur", {
        method: params.method,
        size: Number(mosaicSize.range.value),
        k: Number(gaussianK.value),
        length: params.length,
        angle: Number(motionAngle.range.value)
      });
    });

    motionAngle.range.addEventListener("input", ()=> {
      params.angle = Number(motionAngle.range.value);
      if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("blur", {
        method: params.method,
        size: Number(mosaicSize.range.value),
        k: Number(gaussianK.value),
        length: Number(motionLen.range.value),
        angle: params.angle
      });
    });

    // initial send
    if (typeof window.applyAdvancedRealtime === "function") window.applyAdvancedRealtime("blur", {
      method: params.method,
      size: Number(mosaicSize.range.value),
      k: Number(gaussianK.value),
      length: Number(motionLen.range.value),
      angle: Number(motionAngle.range.value)
    });

    safeAppend(card);
    return;
  }

  // ROTATE (realtime)
  if (cat === "rotate") {
    const card = document.createElement("div");
    card.className = "card p-3";
    card.innerHTML = "<h6>Rotate</h6>";

    // Slider rotate degree
    const s = createSlider(-360, 360, 1, 0);
    card.appendChild(s.wrap);

    s.range.addEventListener("input", () => {
        const angle = Number(s.range.value);
        if (typeof window.applyAdvancedRealtime === "function")
            window.applyAdvancedRealtime("rotate", { angle: angle });
    });

    // --------------------------
    // FLIP BUTTONS (ICON EMOJI)
    // --------------------------
    const btnWrap = document.createElement("div");
    btnWrap.className = "mt-2 d-flex gap-2";

    const btnH = document.createElement("button");
    btnH.className = "btn btn-outline-secondary btn-sm";
    btnH.textContent = "↔️ Flip Horizontal";

    const btnV = document.createElement("button");
    btnV.className = "btn btn-outline-secondary btn-sm";
    btnV.textContent = "↕️ Flip Vertical";

    btnWrap.appendChild(btnH);
    btnWrap.appendChild(btnV);
    card.appendChild(btnWrap);

    // Kirim ke processing.js
    btnH.onclick = () => {
        if (window.applyAdvancedRealtime)
            window.applyAdvancedRealtime("rotate", { flip: "h" });
    };

    btnV.onclick = () => {
        if (window.applyAdvancedRealtime)
            window.applyAdvancedRealtime("rotate", { flip: "v" });
    };

    safeAppend(card);
    return;
}


  // EDGE → submenu jenis citra tepi
if (cat === "edge") {
    const card = document.createElement("div"); 
    card.className = "card p-3";
    card.innerHTML = "<h6>Citra Tepi</h6>";

    // dropdown jenis filter tepi
    const select = document.createElement("select");
    select.className = "form-select mb-2";
    select.innerHTML = `
        <option value="sobel">Sobel</option>
        <option value="prewitt">Prewitt</option>
        <option value="laplace">Laplace</option>
        <option value="roberts">Roberts</option>
        <option value="canny">Canny</option>
    `;
    card.appendChild(select);

    // when changed → kirim ke processing.js
    const update = () => {
        if (typeof window.applyAdvancedRealtime === "function") {
            window.applyAdvancedRealtime("edge", { method: select.value });
        }
    };

    select.addEventListener("change", update);

    // aktifkan default
    update();

    safeAppend(card);
    return;
}

  // COMPRESS: info only (server-side)
  if (cat === "compress") {
    const card = document.createElement("div");
    card.className = "card p-3";
    card.innerHTML = "<h6>Compression (Lossy JPEG)</h6>";

    const s = createSlider(1, 100, 1, 80);
    card.appendChild(s.wrap);

    // update
    const update = () => {
        if (window.applyAdvancedRealtime)
            window.applyAdvancedRealtime("compress", {
                method: "lossy",
                quality: Number(s.range.value)
            });
    };

    s.range.addEventListener("input", update);
    update();

    safeAppend(card);
    return;
}


}

// ensure dropdown change resets previous advanced & shows new UI
if (advSelect) {
  advSelect.addEventListener("change", ()=> onAdvancedChange(advSelect.value));
  // show initial UI
  showAdvancedUI(advSelect.value);
}
