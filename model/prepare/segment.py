from data import np, v, n, f, x, y, z, Z, t, coo_matrix, connected_components

lab=np.full(len(f),'chassis',dtype='<U14')
# recover disconnected front mudguards before classifying the axles.
refs,eq=np.unique(np.round(v,5),axis=0,return_inverse=True)
a=eq[f];mat=coo_matrix((np.ones(f.size),(a.reshape(-1),a[:,[1,2,0]].reshape(-1))),shape=(len(refs),len(refs)))
k,ci=connected_components(mat,directed=False)
size=np.bincount(ci)[ci[a[:,0]]]
cab=(x>-.136)&(y>1.07)&(x<2.014)
lab[cab]='cab'
lab[(x>-.04)&(x<1.52)&(y>2.554)]='roof'
lab[(y>2.04)&(Z>.731)&(x<0)]='cab'
lab[(y>2.436)&(y<2.535)&(x<.15)&(Z>.652)]='cab'
# Glazed areas. Black rubber seals & hardware are retained by the glazing shader.
window=cab&(y>1.13)&(y<2.527)&(x<1.56)&(Z<.727)&((y>1.817)|((x<.836)&(y>1.147)))
lab[window]='window'
for s,side in [(1,'L'),(-1,'R')]:
 pole=(s*z>.438)&(s*z<.727)&(y>1.002)&(x<-.111)
 lab[pole]='airpipe' if s==1 else 'exhaust'
 if s==1:lab[pole&(y>2.523)]='air'
 for front in [True,False]:
  dx,dy=(x+1.143,y-.57) if front else (x-1.216,y-.755)
  radius=np.hypot(dx,dy)
  lim=.609 if front else .795
  wheel=(radius<lim)&(s*z>(.645 if front else .568))
  name=('front' if front else 'rear')+side
  lab[wheel]=name+'Tire'
  lab[wheel&(radius<(.316 if front else .45))]='omit'
 lab[(s*z>.59)&(size>350)&(size<600)]='fender'+side
# Cut out motor space. Keep everything under the oil pan.
lab[(y>.818)&(x<-.129)&(Z<.447)]='omit'
edge=np.interp(x,[-1.64,-1.104,-1.03,-.95,-.883,-.816,-.547,-.196,-.117],[.896,.895,.941,1.061,1.154,1.214,1.269,1.34,1.361])
hood=(x<-.123)&(x>-1.68)&(y>edge)&(y<1.807)&(Z<.42)
lab[hood]='hood'
lab[(x<-.13)&(x>-1.49)&(Z>.41)&(Z<.61)&(y>.694)&(y<.95)]='chassis'
lab[(size<10)]='omit'
lab[(x<-.122)&(x>-.452)&(y>2.10)&(Z>.727)]='cab'
lab[(x<-.095)&(x>-.452)&(y>2.436)&(y<2.535)&(Z>.43)]='cab'
# retain side beacon brackets
lab[(x<0)&(x>-.17)&(Z>.6)&(y>1.661)&(y<1.86)]='cab'
# remove spurious projections from body
lab[(x>1.605)&(y<1.39)&(Z<.48)]='chassis'
def export():
 from pathlib import Path
 import json
 folder=Path('.build/meshy');folder.mkdir(parents=True,exist_ok=True)
 lab[(x>-.103)&(x<1.52)&(y>2.55)]='roof'
 lab[(x<-.264)&(z<-.692)&(y>2.584)]='exhaust'
 lab[(x<-.1)&(x>-.31)&(Z>.46)&(Z<.643)&(y>2.438)&(y<2.536)]=np.where(z[(x<-.1)&(x>-.31)&(Z>.46)&(Z<.643)&(y>2.438)&(y<2.536)]>0,'airpipe','exhaust')
 for s,side in [(1,'L'),(-1,'R')]:
  rr=np.hypot(x-1.216,y-.755)
  select=(s*z>.535)&(s*z<.569)&(rr<.79)&(y<1.45)
  lab[select&(rr>=.45)]='rear'+side+'Tire'
  lab[select&(rr<.45)&(rr>.175)]='omit'
 # Build flat bands at the boundaries of the bottom and sides of the hood.
 mask=(lab=='hood')&(Z<.264)&(x>-1.046)&(y<1.481)
 lab[mask]='omit'
 lab[(lab=='hood')&(x>-.39)&(y<1.33)]='omit'
 # Resize the tire bead where it meets the machined rim, preventing jagged boundaries.
 # The volume cut can leave disconnected islands. Remove small fragments from the cut edges.
 lab[(z<-.561)&(x<-.181)&(x>-.359)&(y>2.543)&(y<2.69)]='exhaust'
 lab[(y>2.57)&(x>-.176)&(x<.001)]='roof'
 lab[(lab=='chassis')&(Z>.83)&(x<.75)&(x>-.5)&(y>.74)]='omit'
 for name,minimum in {'chassis':160,'cab':75,'hood':70,'airpipe':48,'exhaust':42,'roof':45,'window':45,'rearLTire':225,'rearRTire':225}.items():
  ix=np.flatnonzero(lab==name)
  tris=a[ix]
  adj=coo_matrix((np.ones(tris.size),(tris.ravel(),tris[:,[1,2,0]].ravel())),shape=mat.shape)
  _,c=connected_components(adj,directed=False)
  components=c[tris[:,0]]
  counts=np.bincount(components)
  lab[ix[counts[components]<minimum]]='omit'
 groups=[]
 for name in sorted(set(lab)-{'omit'}):
  ix=lab==name
  keep,indices=np.unique(f[ix].reshape(-1),return_inverse=True)
  points=v[keep].copy()
  xx,yy,zz=points.T
  if 'Tire' in name:
   front=name.startswith('front')
   cx,cy,cz=(-1.143,.570,.864) if front else (1.216,.755,.804)
   rad=np.hypot(xx-cx,yy-cy)
   k=np.maximum(rad,.329 if front else .461)/np.maximum(rad,.001)
   xx[:]=cx+(xx-cx)*k
   yy[:]=cy+(yy-cy)*k
   yy[:]=np.maximum(0,yy-.022*np.clip(1-yy/.169,0,1))
   rr=.329 if front else .461
   band=np.clip(1-(rad-rr)/.026,0,1)
   zz[:]=np.sign(zz)*(abs(zz)*(1-band)+band*(cz+np.sign(abs(zz)-cz)*(.144 if front else .203)))
  if name=='hood':
   edge=np.interp(xx,[-1.64,-1.104,-1.03,-.95,-.883,-.816,-.547,-.196,-.117],[.903,.903,.952,1.084,1.181,1.239,1.288,1.344,1.366])
   yy[:]=np.maximum(yy,edge)
   xx[:]=np.minimum(xx,-.118)
  packed=np.hstack([points,n[keep],t[keep]]).astype('<f4')
  data=packed.tobytes()+indices.astype('<u4').tobytes()
  (folder/(name+'.bin')).write_bytes(data)
  groups.append([name,len(points)])
 (folder/'groups.json').write_text(json.dumps(groups))
if __name__=='__main__':export()
