
// GLOBAL STATE
let originalImage = null;
let cameraActive = false;
let videoStream = null;
let activeAdvanced = "none"; // advanced effect currently active
let activeParams = {};       // params from advanced UI
let activeCompression = { method: "lossless", quality: 80 };


// DOM
const fileInput = document.getElementById("fileInput");
const video = document.getElementById("video");

const inputCanvas = document.getElementById("inputCanvas");
const previewCtx = inputCanvas.getContext("2d");

const afterCanvas = document.getElementById("afterCanvas");
const afterCtx = afterCanvas.getContext("2d");

// histograms
const histOriginal = document.getElementById("histOriginal");
const histEdited = document.getElementById("histEdited");

const histOrigCtx = histOriginal.getContext("2d");
const histEditCtx = histEdited.getContext("2d");

const downloadBtn = document.getElementById("downloadBtn");

// temp canvas for sharpen / helpers
let tempCanvas = document.createElement("canvas");

//                DUAL HISTOGRAM
function drawHistogramDual() {
    drawHistogramFromCanvas(inputCanvas, histOriginal, histOrigCtx);
    drawHistogramFromCanvas(afterCanvas, histEdited, histEditCtx);
}

function drawHistogramFromCanvas(sourceCanvas, histCanvas, hctx) {
    if (!sourceCanvas.width) return;

    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const data = sourceCanvas.getContext("2d").getImageData(0,0,w,h).data;

    const histR = new Array(256).fill(0);
    const histG = new Array(256).fill(0);
    const histB = new Array(256).fill(0);

    for (let i=0; i<data.length; i+=4) {
        histR[data[i]]++;
        histG[data[i+1]]++;
        histB[data[i+2]]++;
    }

    const cw = histCanvas.width  = histCanvas.clientWidth;
    const ch = histCanvas.height = histCanvas.clientHeight;

    hctx.clearRect(0, 0, cw, ch);

    // MARGINS
    const leftMargin = 50;
    const bottomMargin = 30;

    const plotW = cw - leftMargin;
    const plotH = ch - bottomMargin;

    // Max scale
    const maxv = Math.max(
        Math.max(...histR),
        Math.max(...histG),
        Math.max(...histB)
    ) || 1;

    const dx = plotW / 256;

    // GRID CONFIG
    const gridConfig = {
        xLines: 6,                // jumlah garis vertikal
        yLines: 5,                // jumlah garis horizontal
        color: "#bbbbbb",         // warna grid
        width: 1,
        dashed: true,             // pakai garis putus-putus
    };

    hctx.strokeStyle = gridConfig.color;
    hctx.lineWidth = gridConfig.width;

    if (gridConfig.dashed) {
        hctx.setLineDash([4, 4]);
    } else {
        hctx.setLineDash([]);
    }

    // DRAW GRID VERTICAL (X)
    for (let i = 0; i <= gridConfig.xLines; i++) {
        const x = leftMargin + (i / gridConfig.xLines) * plotW;

        hctx.beginPath();
        hctx.moveTo(x, 0);
        hctx.lineTo(x, plotH);
        hctx.stroke();

        // tick label
        const labelVal = Math.round((i / gridConfig.xLines) * 255);
        hctx.fillStyle = "#555";
        hctx.font = "11px Arial";
        hctx.textAlign = "center";
        hctx.fillText(labelVal, x, plotH + 15);
    }

    // DRAW GRID HORIZONTAL (Y)
    for (let i = 0; i <= gridConfig.yLines; i++) {
        const y = plotH - (i / gridConfig.yLines) * plotH;

        hctx.beginPath();
        hctx.moveTo(leftMargin, y);
        hctx.lineTo(cw, y);
        hctx.stroke();

        // tick label (pixel count)
        const value = Math.round((i / gridConfig.yLines) * maxv);
        hctx.fillStyle = "#555";
        hctx.textAlign = "right";
        hctx.fillText(value, leftMargin - 8, y + 3);
    }

    // reset dash for plotting histogram
    hctx.setLineDash([]);

    // DRAW RGB CURVES
    function drawCurve(hist, color) {
        hctx.beginPath();
        hctx.strokeStyle = color;
        for (let i=0; i<256; i++) {
            const val = hist[i];
            const y = plotH - (val / maxv) * plotH;
            const x = leftMargin + i * dx;

            if (i === 0) hctx.moveTo(x, y);
            else hctx.lineTo(x, y);
        }
        hctx.stroke();
    }

    drawCurve(histR, "red");
    drawCurve(histG, "lime");
    drawCurve(histB, "blue");

    // AXIS LABELS
    hctx.fillStyle = "#000";
    hctx.textAlign = "center";
    hctx.font = "13px Arial";

    // X label
    hctx.fillText("Intensity (0–255)", leftMargin + plotW / 2, ch - 5);

    // Y label (rotated)
    hctx.save();
    hctx.translate(15, plotH / 2);
    hctx.rotate(-Math.PI / 2);
    hctx.fillText("Pixel Count", 0, 0);
    hctx.restore();

    // LEGEND
    hctx.font = "12px Arial";

    hctx.fillStyle = "red";
    hctx.fillText("Red", leftMargin + 10, 15);

    hctx.fillStyle = "lime";
    hctx.fillText("Green", leftMargin + 60, 15);

    hctx.fillStyle = "blue";
    hctx.fillText("Blue", leftMargin + 130, 15);
}





//           INPUT MODE SWITCH HANDLING

document.getElementById("inputMode").addEventListener("change", (e) => {
    if (e.target.value === "file") {
        stopCamera();
        document.getElementById("openCamera").innerText = "Start Camera";
    }
});


//               FILE INPUT IMAGE

fileInput.addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    const img = new Image();
    img.onload = () => {
        originalImage = document.createElement("canvas");
        originalImage.width = img.width;
        originalImage.height = img.height;
        originalImage.getContext("2d").drawImage(img, 0, 0);

        stopCamera();

        inputCanvas.width = img.width;
        inputCanvas.height = img.height;
        afterCanvas.width = img.width;
        afterCanvas.height = img.height;

        previewCtx.drawImage(img, 0, 0);

        resetAdvancedEffect();
        applyBasicFiltersRealtime();
        drawHistogramDual();
    };
    img.src = URL.createObjectURL(file);
});


//                       CAMERA

document.getElementById("openCamera").addEventListener("click", function () {
    const mode = document.getElementById("inputMode").value;
    if (mode !== "camera") return alert("Switch Input Mode to Camera!");

    if (!cameraActive) {
        startCamera();
        this.innerText = "Stop Camera";
    } else {
        stopCamera();
        this.innerText = "Start Camera";
    }
});

function startCamera() {
    navigator.mediaDevices.getUserMedia({ video: true })
        .then(stream => {
            cameraActive = true;
            videoStream = stream;

            video.srcObject = stream;
            video.play().catch(() => {});

            video.onloadedmetadata = () => {
                inputCanvas.width = video.videoWidth;
                inputCanvas.height = video.videoHeight;
                afterCanvas.width = video.videoWidth;
                afterCanvas.height = video.videoHeight;

                requestAnimationFrame(cameraLoop);
            };
        })
        .catch(err => alert("Camera Error: " + err));
}

function stopCamera() {
    cameraActive = false;

    if (videoStream) {
        videoStream.getTracks().forEach(t => t.stop());
        videoStream = null;
    }
}


//                   CAMERA LOOP

function cameraLoop() {
    if (!cameraActive) return;

    previewCtx.drawImage(video, 0, 0, inputCanvas.width, inputCanvas.height);

    let frame = previewCtx.getImageData(0, 0, inputCanvas.width, inputCanvas.height);
    let edited = applyBasicFilterToFrame(frame);

    if (activeAdvanced !== "none") {
        edited = applyAdvancedEffectLocal(edited);
    }

    afterCtx.putImageData(edited, 0, 0);

    // for canvas-level transforms, apply them on afterCanvas
    if (["rotate","blur","edge"].includes(activeAdvanced)) {
        applyAdvancedCanvasTransforms(afterCanvas, activeAdvanced, activeParams || {});
    }

    // then update histogram
    drawHistogramDual();

    requestAnimationFrame(cameraLoop);
}


//            BASIC FILTER PROCESSING
function applyBasicFiltersRealtime() {
    if (!originalImage) return;

    previewCtx.drawImage(originalImage, 0, 0);

    let frame = previewCtx.getImageData(0, 0, inputCanvas.width, inputCanvas.height);
    let edited = applyBasicFilterToFrame(frame);

    if (activeAdvanced !== "none") {
        edited = applyAdvancedEffectLocal(edited);
    }

    afterCtx.putImageData(edited, 0, 0);

    // for canvas-level transforms, apply them on afterCanvas
    if (["rotate","blur","edge"].includes(activeAdvanced)) {
        applyAdvancedCanvasTransforms(afterCanvas, activeAdvanced, activeParams || {});
    }

    // then update histogram
    drawHistogramDual();

}

function applyBasicFilterToFrame(imgData) {
    const d = imgData.data;

    const brightness = parseFloat(document.getElementById("brightness").value || 0);
    const contrast   = parseFloat(document.getElementById("contrast").value || 1);
    const sharpen    = parseFloat(document.getElementById("sharpen").value || 0);
    const saturation = parseFloat(document.getElementById("saturation").value || 1);

    for (let i = 0; i < d.length; i += 4) {
        let r = d[i], g = d[i+1], b = d[i+2];

        // brightness
        r += brightness; g += brightness; b += brightness;

        // contrast
        r = (r - 128) * contrast + 128;
        g = (g - 128) * contrast + 128;
        b = (b - 128) * contrast + 128;

        // saturation
        const avg = 0.299*r + 0.587*g + 0.114*b;
        r = avg + (r - avg) * saturation;
        g = avg + (g - avg) * saturation;
        b = avg + (b - avg) * saturation;

        d[i]   = Math.max(0, Math.min(255, r));
        d[i+1] = Math.max(0, Math.min(255, g));
        d[i+2] = Math.max(0, Math.min(255, b));
    }

    //         SHARPEN (Unsharp Masking - sesuai modul)
    if (sharpen > 0) {

        const w = imgData.width;
        const h = imgData.height;

        // Copy original data
        const original = new Uint8ClampedArray(d);

        // Blur ringan dengan mean filter 3x3 (sesuai modul)
        const blurred = new Uint8ClampedArray(d);

        const kernel = [
            1/9, 1/9, 1/9,
            1/9, 1/9, 1/9,
            1/9, 1/9, 1/9
        ];

        for (let y = 1; y < h-1; y++) {
            for (let x = 1; x < w-1; x++) {

                let r=0, g=0, b=0;
                let ki = 0;

                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {

                        const idx = ((y + ky) * w + (x + kx)) * 4;
                        const kval = kernel[ki++];

                        r += original[idx] * kval;
                        g += original[idx+1] * kval;
                        b += original[idx+2] * kval;
                    }
                }

                const idx = (y * w + x) * 4;
                blurred[idx] = r;
                blurred[idx+1] = g;
                blurred[idx+2] = b;
                blurred[idx+3] = original[idx+3];
            }
        }

        // Unsharp mask: f + k(f - blurred)
        const k = sharpen; // slider (0–1 normal, can be >1)
        for (let i = 0; i < d.length; i+=4) {
            d[i]     = clampUint8(original[i]     + k * (original[i]     - blurred[i]));
            d[i+1]   = clampUint8(original[i+1]   + k * (original[i+1]   - blurred[i+1]));
            d[i+2]   = clampUint8(original[i+2]   + k * (original[i+2]   - blurred[i+2]));
            // keep alpha
        }
    }

    return imgData;
}

// small helper
function clampUint8(v) { return Math.max(0, Math.min(255, Math.round(v))); }


//                 ADVANCED EFFECTS


// called by processing_advanced.js
window.applyAdvancedRealtime = function(type, params) {
    activeAdvanced = type;
    activeParams = params || {};

    // if not in camera mode apply immediately for static image
    if (!cameraActive) {
        applyBasicFiltersRealtime();
        drawHistogramDual();
    }
    if (type === "compress") {
    activeCompression = {
        method: "lossy",
        quality: params.quality
    };
    return;
}


};

function resetAdvancedEffect() {
    activeAdvanced = "none";
    activeParams = {};
}

// local apply (client-side only)
function applyAdvancedEffectLocal(imgData) {
    const d = imgData.data;

    switch(activeAdvanced) {
        case "negative":
            for (let i=0;i<d.length;i+=4){
                d[i] = 255-d[i];
                d[i+1] = 255-d[i+1];
                d[i+2] = 255-d[i+2];
            }
            break;

        case "grayscale":
            let lvl = (activeParams.level || 100) / 100;   // konversi 0–1
            for (let i = 0; i < d.length; i += 4) {
                const r = d[i], g = d[i+1], b = d[i+2];
                const lum = (r + g + b) / 3;

                d[i]   = r * (1 - lvl) + lum * lvl;
                d[i+1] = g * (1 - lvl) + lum * lvl;
                d[i+2] = b * (1 - lvl) + lum * lvl;
            }
        break;


        case "binary":
            const t = activeParams.threshold || 128;
            for (let i=0;i<d.length;i+=4){
                const lum = (d[i] + d[i+1] + d[i+2]) / 3;
                const val = lum > t ? 255 : 0;
                d[i] = d[i+1] = d[i+2] = val;
            }
            break;

        case "rgb":
            for (let i=0;i<d.length;i+=4){
                d[i]   = clampUint8(d[i]   + Number(activeParams.r || 0));
                d[i+1] = clampUint8(d[i+1] + Number(activeParams.g || 0));
                d[i+2] = clampUint8(d[i+2] + Number(activeParams.b || 0));
            }
            break;
    }

    return imgData;
}

// -----------------------------------------------------
//  BLUR HELPERS (Mosaic, Gaussian, Motion)
// -----------------------------------------------------
function mosaicBlurPixels(pixels, w, h, blockSize) {
    const d = pixels;
    for (let y = 0; y < h; y += blockSize) {
        for (let x = 0; x < w; x += blockSize) {
            let r=0,g=0,b=0,count=0;
            for (let yy = 0; yy < blockSize; yy++) {
                for (let xx = 0; xx < blockSize; xx++) {
                    const px = x + xx;
                    const py = y + yy;
                    if (px >= w || py >= h) continue;
                    const idx = (py * w + px) * 4;
                    r += d[idx]; g += d[idx+1]; b += d[idx+2];
                    count++;
                }
            }
            if (count === 0) continue;
            r = Math.round(r/count); g = Math.round(g/count); b = Math.round(b/count);
            for (let yy = 0; yy < blockSize; yy++) {
                for (let xx = 0; xx < blockSize; xx++) {
                    const px = x + xx;
                    const py = y + yy;
                    if (px >= w || py >= h) continue;
                    const idx = (py * w + px) * 4;
                    d[idx] = r; d[idx+1] = g; d[idx+2] = b;
                }
            }
        }
    }
}

const GAUSSIAN_KERNEL_3 = [
    1/16, 2/16, 1/16,
    2/16, 4/16, 2/16,
    1/16, 2/16, 1/16
];

function gaussianBlurPixels(pixels, w, h, kernel = GAUSSIAN_KERNEL_3, kw = 3) {
    const src = new Uint8ClampedArray(pixels); // copy
    const dst = pixels;
    const half = Math.floor(kw/2);

    for (let y = half; y < h - half; y++) {
        for (let x = half; x < w - half; x++) {
            let r=0,g=0,b=0,ki=0;
            for (let ky = -half; ky <= half; ky++) {
                for (let kx = -half; kx <= half; kx++) {
                    const idx = ((y + ky) * w + (x + kx)) * 4;
                    const kval = kernel[ki++];
                    r += src[idx] * kval;
                    g += src[idx+1] * kval;
                    b += src[idx+2] * kval;
                }
            }
            const i = (y*w + x) * 4;
            dst[i] = clampUint8(r);
            dst[i+1] = clampUint8(g);
            dst[i+2] = clampUint8(b);
        }
    }
}

function motionBlurPixels(pixels, w, h, len = 9, angleDeg = 0) {
    const src = new Uint8ClampedArray(pixels);
    const dst = pixels;

    const angle = (angleDeg || 0) * Math.PI / 180;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const half = Math.floor(len / 2);

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let r=0,g=0,b=0,count=0;
            for (let i = -half; i <= half; i++) {
                const px = Math.round(x + dx * i);
                const py = Math.round(y + dy * i);
                if (px < 0 || py < 0 || px >= w || py >= h) continue;
                const idx = (py * w + px) * 4;
                r += src[idx]; g += src[idx+1]; b += src[idx+2];
                count++;
            }
            const idx0 = (y * w + x) * 4;
            if (count > 0) {
                dst[idx0] = Math.round(r / count);
                dst[idx0+1] = Math.round(g / count);
                dst[idx0+2] = Math.round(b / count);
            } else {
                dst[idx0] = src[idx0];
                dst[idx0+1] = src[idx0+1];
                dst[idx0+2] = src[idx0+2];
            }
        }
    }
}

// -----------------------------------------------------
// Apply canvas-level transforms (rotate / blur / edge)
// -----------------------------------------------------
function applyAdvancedCanvasTransforms(canvas, type, params = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;

    if (type === "rotate") {
    const angle = Number(params.angle || 0);
    const flip = params.flip || null;

    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext("2d");

    tctx.save();
    tctx.translate(w / 2, h / 2);

    // FLIP
    if (flip === "h") {
        tctx.scale(-1, 1);
    } 
    else if (flip === "v") {
        tctx.scale(1, -1);
    }

    // NORMAL ROTATE
    if (angle !== 0) {
        tctx.rotate(angle * Math.PI / 180);
    }

    tctx.drawImage(canvas, -w / 2, -h / 2);
    tctx.restore();

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(tmp, 0, 0);

    return;
}


    if (type === "blur") {
        // If params.method is provided, use pixel-level blur.
        // Fallback: scale trick (fast, cheap)
        const method = (params.method || "scale").toLowerCase();

        // fast scale-blur (kept for backward compatibility if method=scale)
        if (method === "scale") {
            const size = Number(params.size || 5);
            const scale = Math.max(0.15, 1 - size/50); // smaller = more blur
            const sw = Math.max(1, Math.round(w * scale));
            const sh = Math.max(1, Math.round(h * scale));
            const tmp = document.createElement("canvas");
            tmp.width = sw; tmp.height = sh;
            tmp.getContext("2d").drawImage(canvas, 0, 0, sw, sh);
            ctx.clearRect(0,0,w,h);
            ctx.drawImage(tmp, 0, 0, sw, sh, 0, 0, w, h);
            return;
        }

        // pixel-level blur: read imageData
        try {
            const src = ctx.getImageData(0,0,w,h);
            const pixels = src.data;

            if (method === "mosaic") {
                const block = Math.max(1, Number(params.size || 8));
                mosaicBlurPixels(pixels, w, h, block);
            } else if (method === "gaussian") {
                // optionally support kernel size via params.k (3 or 7)
                const ksize = Number(params.k || 3);
                if (ksize === 3) gaussianBlurPixels(pixels, w, h, GAUSSIAN_KERNEL_3, 3);
                else if (ksize === 7) {
                    // 7x7 kernel from module (normalized)
                    const k7 = [
                        1,1,2,2,2,1,1,
                        1,2,2,4,2,2,1,
                        2,2,4,8,4,2,2,
                        2,4,8,16,8,4,2,
                        1,2,2,4,2,2,1,
                        1,2,2,4,2,2,1,
                        2,2,4,8,4,2,2
                    ];
                    // normalize k7
                    const sum = k7.reduce((a,b)=>a+b,0);
                    const k7norm = k7.map(v => v / sum);
                    gaussianBlurPixels(pixels, w, h, k7norm, 7);
                } else {
                    gaussianBlurPixels(pixels, w, h, GAUSSIAN_KERNEL_3, 3);
                }
            } else if (method === "motion") {
                const len = Math.max(1, Math.min(200, Number(params.length || 9)));
                const angle = Number(params.angle || 0);
                motionBlurPixels(pixels, w, h, len, angle);
            }

            ctx.putImageData(src, 0, 0);
        } catch (e) {
            console.warn("pixel-level blur failed, fallback to scale-blur", e);
            // fallback
            const size = Number(params.size || 5);
            const scale = Math.max(0.15, 1 - size/50);
            const sw = Math.max(1, Math.round(w * scale));
            const sh = Math.max(1, Math.round(h * scale));
            const tmp = document.createElement("canvas");
            tmp.width = sw; tmp.height = sh;
            tmp.getContext("2d").drawImage(canvas, 0, 0, sw, sh);
            ctx.clearRect(0,0,w,h);
            ctx.drawImage(tmp, 0, 0, sw, sh, 0, 0, w, h);
        }
        return;
    }

    if (type === "edge") {
    try {
        const method = params.method || "sobel";

        const src = ctx.getImageData(0,0,w,h);
        const dst = ctx.createImageData(w,h);
        const s = src.data, d = dst.data;

        let kernelX = null;
        let kernelY = null;
        let laplace = null;

        // PILIH KERNEL BERDASARKAN METODE
        if (method === "sobel") {
            kernelX = [-1,0,1,-2,0,2,-1,0,1];
            kernelY = [-1,-2,-1,0,0,0,1,2,1];
        }
        else if (method === "prewitt") {
            kernelX = [-1,0,1,-1,0,1,-1,0,1];
            kernelY = [-1,-1,-1,0,0,0,1,1,1];
        }
        else if (method === "roberts") {
            kernelX = [1,0,0,-1];
            kernelY = [0,1,-1,0];
        }
        else if (method === "laplace") {
            laplace = [0,-1,0,-1,4,-1,0,-1,0];
        }
        else if (method === "canny") {
            // CANNY:  simple approximation = Sobel magnitude + threshold  
            kernelX = [-1,0,1,-2,0,2,-1,0,1];
            kernelY = [-1,-2,-1,0,0,0,1,2,1];
        }

        
        // PROSES EDGE DETECTION
        for (let y=1; y<h-1; y++) {
            for (let x=1; x<w-1; x++) {

                let gx=0, gy=0;

                if (laplace) {
                    // LAPLACE
                    let sum=0;
                    for (let ky=0; ky<3; ky++) {
                        for (let kx=0; kx<3; kx++) {
                            const px = ((y+ky-1)*w + (x+kx-1))*4;
                            const lum = 0.299*s[px] + 0.587*s[px+1] + 0.114*s[px+2];
                            sum += lum * laplace[ky*3 + kx];
                        }
                    }
                    const i = (y*w + x)*4;
                    d[i] = d[i+1] = d[i+2] = Math.min(255, Math.max(0, sum+128));
                    d[i+3] = 255;
                }

                else if (method === "roberts") {
                    const i = (y*w + x)*4;

                    const p1 = ((y)*w + x)*4;
                    const p2 = ((y)*w + (x+1))*4;
                    const p3 = ((y+1)*w + x)*4;
                    const p4 = ((y+1)*w + (x+1))*4;

                    const lum1 = 0.299*s[p1] + 0.587*s[p1+1] + 0.114*s[p1+2];
                    const lum2 = 0.299*s[p2] + 0.587*s[p2+1] + 0.114*s[p2+2];
                    const lum3 = 0.299*s[p3] + 0.587*s[p3+1] + 0.114*s[p3+2];
                    const lum4 = 0.299*s[p4] + 0.587*s[p4+1] + 0.114*s[p4+2];

                    gx = lum1 - lum4;
                    gy = lum2 - lum3;

                    const mag = Math.sqrt(gx*gx + gy*gy);
                    d[i] = d[i+1] = d[i+2] = mag;
                    d[i+3] = 255;
                }

                else {
                    // SOBEL, PREWITT, CANNY (approx sobel magnitude)
                    let k = 0;
                    let sumX = 0, sumY = 0;

                    for (let ky=0; ky<3; ky++) {
                        for (let kx=0; kx<3; kx++) {
                            const px = ((y+ky-1)*w + (x+kx-1))*4;
                            const lum = 0.299*s[px] + 0.587*s[px+1] + 0.114*s[px+2];
                            sumX += lum * kernelX[k];
                            sumY += lum * kernelY[k];
                            k++;
                        }
                    }

                    const mag = Math.sqrt(sumX*sumX + sumY*sumY);

                    const i = (y*w + x)*4;
                    d[i] = d[i+1] = d[i+2] = method==="canny" ? (mag > 50 ? 255 : 0) : mag;
                    d[i+3] = 255;
                }
            }
        }

        ctx.putImageData(dst, 0, 0);

    } catch (e) {
        console.warn("edge transform failed", e);
    }
    return;
}

    // default: nothing
}


//                BASIC SLIDER EVENTS

["brightness","contrast","sharpen","saturation"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
        if (!cameraActive) {
            applyBasicFiltersRealtime();
            drawHistogramDual();
        }
    });
});


//          DOWNLOAD EDITED CANVAS AS IMAGE

const downloadEditedBtn = document.getElementById("downloadEdited");

if (downloadEditedBtn) {
    downloadEditedBtn.addEventListener("click", () => {

        if (!afterCanvas.width || !afterCanvas.height) {
            alert("No edited image to download!");
            return;
        }

        let url;

        // ambil parameter compression dari advanced
        const q = activeCompression.quality / 100;
        url = afterCanvas.toDataURL("image/jpeg", q);


        const link = document.createElement("a");

        // nama file otomatis sesuai metode
        link.download = "edited_image.jpg";


        link.href = url;
        link.click();
    });
}


const resetBtn = document.getElementById("resetBtn");
if (resetBtn) {
    resetBtn.addEventListener("click", () => {
        if (document.getElementById("brightness")) document.getElementById("brightness").value = 0;
        if (document.getElementById("contrast")) document.getElementById("contrast").value = 1;
        if (document.getElementById("sharpen")) document.getElementById("sharpen").value = 0;
        if (document.getElementById("saturation")) document.getElementById("saturation").value = 1;

        resetAdvancedEffect();

        if (!cameraActive) {
            applyBasicFiltersRealtime();
            drawHistogramDual();
        }
    });
}
