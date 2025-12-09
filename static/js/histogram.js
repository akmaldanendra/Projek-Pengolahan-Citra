
const histOriginal = document.getElementById("histOriginal");
const histEdited   = document.getElementById("histEdited");

const ctxOrig = histOriginal.getContext("2d");
const ctxEdit = histEdited.getContext("2d");



//   RESIZE HANDLER (Fix blurry canvas)

function resizeHistCanvas(canvas) {
    const DPR = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    canvas.width  = w * DPR;
    canvas.height = h * DPR;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}



//   DRAW RGB + GRAY HISTOGRAM FOR A CANVAS

function drawHistogram(canvasSrc, canvasHist, ctx) {
    if (!canvasSrc.width || !canvasSrc.height) return;

    resizeHistCanvas(canvasHist);

    const w = canvasSrc.width;
    const h = canvasSrc.height;

    const srcCtx = canvasSrc.getContext("2d");
    const img = srcCtx.getImageData(0, 0, w, h);
    const data = img.data;

    // bins
    const R = new Uint32Array(256);
    const G = new Uint32Array(256);
    const B = new Uint32Array(256);
    const Gray = new Uint32Array(256);

    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i+1];
        const b = data[i+2];

        R[r]++; G[g]++; B[b]++;
        Gray[((r + g + b) / 3) | 0]++;
    }

    const maxVal = Math.max(
        Math.max(...R),
        Math.max(...G),
        Math.max(...B),
        Math.max(...Gray),
        1
    );

    const W = canvasHist.clientWidth;
    const H = canvasHist.clientHeight;
    const barW = W / 256;

    ctx.clearRect(0, 0, W, H);

    // Background white
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Gray
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#d0d4d8";
    for (let i = 0; i < 256; i++) {
        const barH = (Gray[i] / maxVal) * H;
        ctx.fillRect(i * barW, H - barH, barW, barH);
    }

    // RED
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "rgba(255,0,0,0.55)";
    for (let i = 0; i < 256; i++) {
        const barH = (R[i] / maxVal) * H;
        ctx.fillRect(i * barW, H - barH, barW, barH);
    }

    // GREEN
    ctx.fillStyle = "rgba(0,255,0,0.55)";
    for (let i = 0; i < 256; i++) {
        const barH = (G[i] / maxVal) * H;
        ctx.fillRect(i * barW, H - barH, barW, barH);
    }

    // BLUE
    ctx.fillStyle = "rgba(0,120,255,0.55)";
    for (let i = 0; i < 256; i++) {
        const barH = (B[i] / maxVal) * H;
        ctx.fillRect(i * barW, H - barH, barW, barH);
    }

    ctx.globalAlpha = 1;
}




//   EXTERNAL CALL — processing.js akan panggil ini

window.drawHistogramDual = function () {
    drawHistogram(inputCanvas, histOriginal, ctxOrig);
    drawHistogram(afterCanvas, histEdited,  ctxEdit);
};
