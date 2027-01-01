/* 写実の円盤。色と文字の絵（canvas）を回し、Blender で取り出した光（動かない）を掛ける。
   最後に Blender と同じ明るさの曲線（lut）を通すので、まわりの絵と色がそろう。回っている間は、回転のぶれも付ける */
/* 面のざらつき。麻の断面（sisal）か、塗った鉄。盤の絵に一度だけ掛けておく */
const grain=sisal=>{
  const S=2048,mk=()=>{const c=document.createElement('canvas');c.width=c.height=S;return c.getContext('2d');};
  const noise=(n,lo,hi)=>{const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),m=g.createImageData(n,n);for(let i=0;i<m.data.length;i+=4){const v=255*((lo+(hi-lo)*Math.random())/hi)**(1/2.2);m.data[i]=m.data[i+1]=m.data[i+2]=v;m.data[i+3]=255;}g.putImageData(m,0,0);return c;};
  const lay=(...L)=>{const g=mk();for(const [n,lo,hi,a] of L){g.globalAlpha=a;g.drawImage(noise(n,lo,hi),0,0,S,S);}return g;};
  const a=sisal?lay([900,.42,1.4,1],[420,.42,1.4,.45]):lay([700,.90,1.04,1]),b=sisal?lay([18,.8,1.2,1],[64,.8,1.2,.4]):lay([14,.86,1.1,1],[46,.86,1.1,.4]);
  a.globalCompositeOperation='multiply';a.drawImage(b.canvas,0,0);return a.canvas;
};
window.Disc=function(canvas,o){
  /* o: {r:盤の半径/絵の半分の幅, light, spec, lut, gain:[light,spec], sisal:麻の盤（ざらつきと針金を付ける）, rings:[針金の輪の半径×4]} */
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});if(!gl)throw new Error('WebGL2');
  const V=`#version 300 es
  in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0,1);}`;
  const F=`#version 300 es
  precision highp float;in vec2 q;out vec4 c;
  uniform sampler2D art,light,spec,lut;uniform float R,ang,blur,px,sectors,mode;uniform int N;const float W=.0052;uniform vec2 gain;uniform float ring[5];
  vec3 lin(vec3 v){return pow(v,vec3(2.2));}
  // 針金：断面の丸みから、上の明かりの反射を出す。u=-1..1 は針金の幅、d=幅の向き（画面）
  vec3 wire(vec3 b,float x,float w,vec2 d){
    float s=smoothstep(w*3.4,w*.8,abs(x+w*1.3*d.y));b*=1.-.55*s;
    float a=1.-smoothstep(w-px,w+px,abs(x));if(a<=0.)return b;
    float u=clamp(x/w,-1.,1.);vec3 n=vec3(d*u,sqrt(1.-u*u*.98));float l=max(0.,dot(n,normalize(vec3(-.25,.75,.6))));
    return mix(b,vec3(.10)+vec3(.62,.58,.52)*pow(l,3.)*.7+vec3(1.6,1.4,1.1)*pow(l,40.),a);}
  void main(){
    float r=length(q)/R;if(r>1.004){c=vec4(0);return;}
    vec2 uv=q*.5+.5;vec3 L=texture(light,vec2(uv.x,1.-uv.y)).rgb;L=L*L*gain.x;vec3 S=texture(spec,vec2(uv.x,1.-uv.y)).rgb;S=S*S*gain.y;
    vec3 sum=vec3(0);float j=N>1?fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5:0.;
    for(int i=0;i<N;i++){
      float a=ang+(N>1?(float(i)+j)/float(N)*blur:0.),s=sin(a),k=cos(a);vec2 b=mat2(k,s,-s,k)*q/R; // 盤の上の位置
      vec3 z=lin(texture(art,b*vec2(.5,-.5)+.5).rgb)*L;
      if(mode>.5){
        float th=atan(b.x,b.y),st=6.2831853/sectors,d=(fract(th/st)-.5)*st;
        if(r>ring[1]&&r<ring[3]){float A=atan(q.x,q.y);z=wire(z,d*r,W,vec2(cos(A),-sin(A)));}
        for(int m=0;m<4;m++)z=wire(z,r-ring[m],W,normalize(q));
      }
      sum+=z;
    }
    vec3 v=sum/float(N)+S;v=mix(v,vec3(dot(v,vec3(.3,.55,.15))),.10);
    vec3 e=clamp((log2(max(v,1e-5))+10.)/16.,0.,1.);v=vec3(texture(lut,vec2(e.r,.5)).r,texture(lut,vec2(e.g,.5)).g,texture(lut,vec2(e.b,.5)).b);
    float al=1.-smoothstep(1.-px*1.5,1.+px*.5,r);c=vec4(v*al,al);}`;
  const P=gl.createProgram();for(const [t,s] of[[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(P,h);}
  gl.bindAttribLocation(P,0,'p');gl.linkProgram(P);gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(gl.getAttribLocation(P,'p'),2,gl.FLOAT,false,0,0);
  const U=n=>gl.getUniformLocation(P,n),an=gl.getExtension('EXT_texture_filter_anisotropic');
  const put=(k,n,src,mip)=>{const t=put[n]||(put[n]=gl.createTexture());gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
    for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip){gl.generateMipmap(gl.TEXTURE_2D);if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);}gl.uniform1i(U(n),k);};
  const dark=document.createElement('canvas');dark.width=dark.height=2;const dx=dark.getContext('2d');dx.fillRect(0,0,2,2);
  put(1,'light',o.light);put(2,'spec',o.spec||dark);put(3,'lut',o.lut);gl.uniform1f(U('R'),o.r);gl.uniform2f(U('gain'),o.gain[0]*(o.sisal?1.45:1.12),o.gain[1]); // ざらつきで暗くなる分を戻す
  gl.uniform1f(U('mode'),o.sisal?1:0);gl.uniform1fv(U('ring'),o.rings||[0,0,0,0,0]);
  const ua=U('ang'),ub=U('blur'),us=U('sectors'),ux=U('px'),un=U('N'),grit=grain(o.sisal);
  return{light(i){put(1,'light',i);},size(n){if(canvas.width===n)return;canvas.width=canvas.height=n;gl.viewport(0,0,n,n);},art(c,n,slot=0){const g=c.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='multiply';g.drawImage(grit,0,0,c.width,c.height);g.restore();put(0,'art'+slot,c,true);gl.uniform1f(us,n);},
    /* 使わなくなった盤の絵（keep 枚目から後ろ）を捨てる */
    trim(keep){for(const k of Object.keys(put))if(/^art\d/.test(k)&&+k.slice(3)>=keep){gl.deleteTexture(put[k]);delete put[k];}},
    /* ang: 時計回りの角度、blur: 1コマの間に回る角度、slot: 何枚目の盤の絵を使うか */
    draw(ang,blur=0,slot=0){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,put['art'+slot]||null);gl.uniform1f(ux,2/canvas.width/o.r);gl.uniform1f(ua,ang);const b=Math.min(.35,Math.abs(blur));gl.uniform1f(ub,b*Math.sign(blur));gl.uniform1i(un,Math.max(1,Math.min(12,Math.ceil(b*canvas.width*.09))));gl.drawArrays(gl.TRIANGLES,0,3);}};
};
