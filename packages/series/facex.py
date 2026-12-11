# Face position at given times, for the reel crop (reel-cut-plan.mjs faceX).
# Usage: python facex.py <video> <t1,t2,...> [--rotate]
# Prints a JSON list in input order: [{"t": seconds, "x": 0..1, "y": 0..1, "w": frame width, "h": frame height} | null]
# x/y are the centre of the LARGEST face found, relative to the frame as analysed. Frames are analysed as OpenCV
# returns them (recent OpenCV applies rotation metadata). Pass --rotate only if a landscape recording still comes back
# in portrait: portrait frames are then turned 90 degrees counter-clockwise. Uses MediaPipe's legacy `solutions.face_detection` API (tested with
# mediapipe 0.10.x); newer MediaPipe releases may need the Tasks API instead. Offline: nothing is uploaded.
import sys, json, cv2, mediapipe as mp

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    rotate = '--rotate' in sys.argv
    src, ts = args[0], [float(x) for x in args[1].split(',')]
    cap = cv2.VideoCapture(src)
    fd = mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.4)
    out = []
    for t in ts:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, fr = cap.read()
        if not ok:
            out.append(None); continue
        if rotate and fr.shape[0] > fr.shape[1]:
            fr = cv2.rotate(fr, cv2.ROTATE_90_COUNTERCLOCKWISE)
        r = fd.process(cv2.cvtColor(fr, cv2.COLOR_BGR2RGB))
        if not r.detections:
            out.append(None); continue
        b = max((d.location_data.relative_bounding_box for d in r.detections), key=lambda b: b.width * b.height)
        out.append({'t': t, 'x': round(b.xmin + b.width / 2, 4), 'y': round(b.ymin + b.height / 2, 4),
                    'w': fr.shape[1], 'h': fr.shape[0]})
    print(json.dumps(out))

if __name__ == '__main__':
    main()
