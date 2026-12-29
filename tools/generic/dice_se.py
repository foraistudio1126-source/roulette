"""サイコロとコインの音を作る。使い方: python dice_se.py <サイコロの音源 mp3> （リポジトリの一番上で実行）
  se/se_dice.wav  音源から衝突音を7つ切り抜き、0.1秒ずつ並べる（強い音→弱い音の順）
  se/se_coin.wav  コインの音。金属の円板の響きを計算で作る（弾く音0.9秒、当たる音0.5秒×2）"""
import sys,subprocess,wave,numpy as np,imageio_ffmpeg
SR=44100;a=np.frombuffer(subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-i',sys.argv[1],'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,'<f4')
def save(p,x):
    w=wave.open(p,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());w.close();print(p,round(len(x)/SR,3),'秒')
# 音の立ち上がり（秒）と長さ。次の音の手前で切る
out=[]
for at,ln in((.128,.066),(.081,.044),(.294,.090),(.195,.046),(.242,.050),(.450,.054),(.505,.090)):
    i=int(at*SR);j=i-200+int(np.argmax(np.abs(a[i-200:i+500])>.25*np.abs(a[i:i+900]).max()))-44;x=a[j:j+int(ln*SR)].copy();n=len(x);x*=.8/np.abs(x).max()
    f=int(.018*SR);x[-f:]*=np.linspace(1,0,f)**2;x[:22]*=np.linspace(0,1,22);y=np.zeros(int(.1*SR));y[:n]=x;out.append(y)
save('se/se_dice.wav',np.concatenate(out))
rng=np.random.default_rng(4);MODE=((3150,1.,1.),(5230,.75,.8),(7340,.55,.62),(8120,.35,.5),(10900,.28,.36),(13600,.15,.25)) # 周波数・強さ・のび
def ring(sec,dec,bright=1.,thud=0.):
    t=np.arange(int(sec*SR))/SR;x=np.zeros_like(t)
    for k,(f,g,d) in enumerate(MODE):x+=g*bright**k*np.exp(-t/(dec*d))*(np.sin(2*np.pi*f*t)+.7*np.sin(2*np.pi*f*1.0043*t+1.))
    x*=.18;x+=rng.normal(0,1,len(t))*np.exp(-t/.0016)*.35+thud*np.sin(2*np.pi*(150+140*np.exp(-t/.012))*t)*np.exp(-t/.032);x*=np.minimum(1,t/.0004)*np.minimum(1,(sec-t)/.03);return x*.8/np.abs(x).max()
t=np.arange(int(.9*SR))/SR;flick=ring(.9,.26)*(1-.35*(.5-.5*np.cos(2*np.pi*8.5*t))) # 回るたびに、響きがゆれる
save('se/se_coin.wav',np.concatenate([flick,ring(.5,.085,.9,.55),ring(.5,.045,.8,.45)]))
