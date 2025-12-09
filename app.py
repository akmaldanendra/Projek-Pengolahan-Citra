from flask import Flask, render_template, request, send_file
import re, base64, io
import numpy as np
import cv2
from PIL import Image

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # <-- ini baru aktif


def readb64(dataurl):
    if not dataurl:
        return None
    s = re.sub('^data:image/.+;base64,', '', dataurl)
    b = base64.b64decode(s)
    arr = np.frombuffer(b, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    return img

def send_cv2(img, ext='.png', jpeg_quality=90):
    if ext == '.jpg' or ext == '.jpeg':
        is_success, im_buf_arr = cv2.imencode('.jpg', img, [int(cv2.IMWRITE_JPEG_QUALITY), jpeg_quality])
        return io.BytesIO(im_buf_arr.tobytes())
    else:
        is_success, im_buf_arr = cv2.imencode('.png', img)
        return io.BytesIO(im_buf_arr.tobytes())

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/process/grayscale', methods=['POST'])
def proc_grayscale():
    img = readb64(request.form.get('camera_image'))
    if img is None:
        return "no image", 400
    level = int(request.form.get('level', 100))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray_bgr = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
    out = cv2.addWeighted(img, (100-level)/100.0, gray_bgr, level/100.0, 0)
    return send_file(send_cv2(out), mimetype='image/png')

@app.route('/process/negative', methods=['POST'])
def proc_negative():
    img = readb64(request.form.get('camera_image'))
    if img is None:
        return "no image", 400
    out = 255 - img
    return send_file(send_cv2(out), mimetype='image/png')

@app.route('/process/compress', methods=['POST'])
def proc_compress():
    img = readb64(request.form.get('camera_image'))
    if img is None:
        return "no image", 400
    mode = request.form.get('mode', 'jpeg')
    val = int(request.form.get('value', 80))
    if mode == 'jpeg':
        return send_file(send_cv2(img, ext='.jpg', jpeg_quality=val), mimetype='image/jpeg')
    else:
        return send_file(send_cv2(img, ext='.png'), mimetype='image/png')

@app.route('/process/blur', methods=['POST'])
def proc_blur():
    img = readb64(request.form.get('camera_image'))
    if img is None:
        return "no image", 400
    blur_type = request.form.get('blur_type', 'gaussian')
    val = int(request.form.get('value', 5))
    angle = float(request.form.get('angle', 0))
    if val % 2 == 0:
        val += 1
    if blur_type == 'gaussian':
        out = cv2.GaussianBlur(img, (val, val), 0)
    else:
        k = val
        kernel = np.zeros((k,k))
        cx = k//2
        kernel[cx,:] = 1.0
        M = cv2.getRotationMatrix2D((cx,cx), angle, 1.0)
        kernel = cv2.warpAffine(kernel, M, (k,k))
        kernel = kernel / kernel.sum()
        out = cv2.filter2D(img, -1, kernel)
    return send_file(send_cv2(out), mimetype='image/png')

@app.route('/process/rotate', methods=['POST'])
def proc_rotate():
    img = readb64(request.form.get('camera_image'))
    if img is None: return "no image", 400
    angle = float(request.form.get('angle', 0))
    (h,w) = img.shape[:2]
    M = cv2.getRotationMatrix2D((w/2,h/2), angle, 1.0)
    cos = abs(M[0,0]); sin = abs(M[0,1])
    nw = int((h * sin) + (w * cos))
    nh = int((h * cos) + (w * sin))
    M[0,2] += (nw/2) - w/2
    M[1,2] += (nh/2) - h/2
    out = cv2.warpAffine(img, M, (nw, nh), borderMode=cv2.BORDER_REPLICATE)
    return send_file(send_cv2(out), mimetype='image/png')

@app.route('/process/binary', methods=['POST'])
def proc_binary():
    img = readb64(request.form.get('camera_image'))
    if img is None: return "no image", 400
    thr = int(request.form.get('threshold', 128))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, bw = cv2.threshold(gray, thr, 255, cv2.THRESH_BINARY)
    out = cv2.cvtColor(bw, cv2.COLOR_GRAY2BGR)
    return send_file(send_cv2(out), mimetype='image/png')

@app.route('/process/edge', methods=['POST'])
def proc_edge():
    img = readb64(request.form.get('camera_image'))
    if img is None: return "no image", 400
    thr = int(request.form.get('threshold', 80))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, thr, max(255, thr*2))
    out = cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
    return send_file(send_cv2(out), mimetype='image/png')

@app.route('/process/rgb', methods=['POST'])
def proc_rgb():
    img = readb64(request.form.get('camera_image'))
    if img is None: return "no image", 400
    r = int(request.form.get('r',0)); g = int(request.form.get('g',0)); b = int(request.form.get('b',0))
    out = img.astype(np.int16)
    out[:,:,2] = np.clip(out[:,:,2] + r, 0,255)
    out[:,:,1] = np.clip(out[:,:,1] + g, 0,255)
    out[:,:,0] = np.clip(out[:,:,0] + b, 0,255)
    out = out.astype(np.uint8)
    return send_file(send_cv2(out), mimetype='image/png')

if __name__ == '__main__':
    app.run(debug=True)
