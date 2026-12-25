"""Deterministic synthetic camera test targets, generated from vector primitives."""
from pathlib import Path
import numpy as np
import cv2,json
out=Path(__file__).resolve().parents[1]/'android/app/src/androidTest/assets'
rng=np.random.default_rng(511)
truth=[]
for i,variant in enumerate(['angle','shadow','contrast','glare','blur','noise','side','full']):
    page=np.full((920,720,3),226 if variant in ['glare','contrast'] else 247,dtype=np.uint8)
    cv2.putText(page,'FIELD INSPECTION',(42,89),cv2.FONT_HERSHEY_SIMPLEX,1.6,(48,57,73),3)
    for j,label in enumerate(['Name','Vehicle','Date','Location','Phone','Signature']):
        y=181+j*110
        cv2.putText(page,label,(45,y),cv2.FONT_HERSHEY_SIMPLEX,.95,(44,57,75),2)
        cv2.line(page,(45,y+44),(662,y+44),(60,60,60),2)
    left=80+14*i
    dst=np.float32([[left,92],[928,31+i*14],[891-i*12,1104],[63+i*2,1020]])
    if variant=='side':dst=np.float32([[178,182],[871,42],[964,1000],[42,1125]])
    src=np.float32([[0,0],[719,0],[719,919],[0,919]])
    if variant=='shadow':page=(page*np.linspace(.5,1,720)[None,:,None]).astype(np.uint8)
    if variant=='glare':
        page=(page*.76).astype(np.uint8)
        cv2.circle(page,(187,423),136,(255,255,255),-1)
    bg=(196,196,196) if variant=='contrast' else (70,74,66)
    a=cv2.warpPerspective(page,cv2.getPerspectiveTransform(src,dst),(1024,1200),borderValue=bg)
    if variant=='noise':a=np.clip(a.astype(float)+rng.normal(0,12,a.shape),0,255).astype(np.uint8)
    if variant=='blur':a=cv2.GaussianBlur(a,(31,31),9)
    if variant=='full':a=page
    cv2.imwrite(str(out/(variant+'.jpg')),a,[cv2.IMWRITE_JPEG_QUALITY,93])
    truth.append(dict(name=variant,points=(dst/[1024,1200]).flatten().tolist()))
(out/'corners.json').write_text(json.dumps(truth))
