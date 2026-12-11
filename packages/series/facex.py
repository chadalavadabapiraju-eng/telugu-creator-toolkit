# face centre x (0..1 of the displayed 1920x1080 frame) at given times; prints JSON {time: cx}
import sys, json, cv2, mediapipe as mp
src=sys.argv[1]; ts=[float(x) for x in sys.argv[2].split(',')]
cap=cv2.VideoCapture(src); fd=mp.solutions.face_detection.FaceDetection(model_selection=1,min_detection_confidence=0.4)
out={}
for t in ts:
    cap.set(cv2.CAP_PROP_POS_MSEC,t*1000); ok,fr=cap.read()
    if not ok: continue
    if fr.shape[0]>fr.shape[1]: fr=cv2.rotate(fr,cv2.ROTATE_90_COUNTERCLOCKWISE)
    r=fd.process(cv2.cvtColor(fr,cv2.COLOR_BGR2RGB))
    if r.detections:
        b=r.detections[0].location_data.relative_bounding_box; out[str(t)]=[round(b.xmin+b.width/2,4),round(b.ymin+b.height/2,4),fr.shape[1],fr.shape[0]]
print(json.dumps(out))
