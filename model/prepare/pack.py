from data import image_data
from io import BytesIO
from PIL import Image
from pathlib import Path
out=Path('.build/meshy')
for src,name,size,q in [(1,'color',2560,88),(0,'normal',1536,76),(2,'mr',1024,72)]:
 im=Image.open(BytesIO(image_data(src))).convert('RGB').resize((size,size),Image.Resampling.LANCZOS)
 im.save(out/(name+'.webp'),quality=q,method=5)
 im.save(out/(name+'.jpg'),quality=95,subsampling=0)
print([(p.name,p.stat().st_size) for p in out.glob('*.webp')])
