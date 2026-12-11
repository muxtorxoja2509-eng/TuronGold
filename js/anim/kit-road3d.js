// Turon Gold — deterministic local WebGL scenes, composed in the animation worker.
(function () {
  'use strict';
  const normalUp=[0,1,0], axleZ=1.36;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const mix = (a, b, t) => a * (1 - t) + b * t;
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const add = (a, b) => a.map((value, i) => value + b[i]);
  const sub = (a, b) => a.map((value, i) => value - b[i]);
  const scale = (v, s) => v.map(value => value * s);
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => scale(v, 1 / (Math.hypot(...v) || 1));
  const rgb = hex => [16, 8, 0].map(shift => ((hex >> shift) & 255) / 255);

  function randomGenerator(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function hash(x, z) {
    let n = Math.imul(x + 12989, 374761393) ^ Math.imul(z + 7621, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = smooth(0, 1, x - ix), fz = smooth(0, 1, z - iz);
    return mix(mix(hash(ix, iz), hash(ix + 1, iz), fx), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
  }

  function multiply(a, b) {
    const m = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        m[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
      }
    }
    return m;
  }

  function cameraFrame(eye, target) {
    const back = unit(sub(eye, target));
    const right = unit(cross([0, 1, 0], back));
    const up = cross(back, right);
    const view = new Float32Array([
      right[0], up[0], back[0], 0,
      right[1], up[1], back[1], 0,
      right[2], up[2], back[2], 0,
      -dot(eye, right), -dot(eye, up), -dot(eye, back), 1
    ]);
    return { view, right, up, forward: scale(back, -1) };
  }

  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
  }

  function ortho(radius, near, far) {
    return new Float32Array([1/radius,0,0,0, 0,1/radius,0,0, 0,0,-2/(far-near),0, 0,0,-(far+near)/(far-near),1]);
  }

  function modelMatrix(point, yaw = 0, roll = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
    return new Float32Array([c,0,-s,0, s*sr,cr,c*sr,0, s*cr,-sr,c*cr,0, ...point,1]);
  }

  function transformPoint(matrix, [x,y,z]) {
    return [0,1,2].map(i => matrix[i]*x+matrix[i+4]*y+matrix[i+8]*z+matrix[i+12]);
  }

  function screenPosition(point, viewProjection) {
    const [x,y,z]=transformPoint(viewProjection,point);
    const w=viewProjection[3]*point[0]+viewProjection[7]*point[1]+viewProjection[11]*point[2]+viewProjection[15];
    return [(x/w+1)*50,(1-y/w)*50,z/w];
  }

  class Geometry {
    constructor() { this.vertices = []; }

    triangle(a, b, c, color, material, normals, uvs) {
      const face = normals || unit(cross(sub(b, a), sub(c, a)));
      [a, b, c].forEach((p, i) => {
        const n = Array.isArray(face[0]) ? face[i] : face;
        const tint = Array.isArray(color[0]) ? color[i] : color;
        this.vertices.push(...p, ...n, ...tint, material, ...(uvs ? uvs[i] : [0, 0]));
      });
    }

    quad(a, b, c, d, color, material = 0, normal) {
      this.triangle(a, b, c, color, material, normal, [[0,0],[1,0],[1,1]]);
      this.triangle(a, c, d, color, material, normal, [[0,0],[1,1],[0,1]]);
    }

    box(x, y, z, w, h, d, color, material = 0, yaw = 0) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const corner = (a, b, e) => [x + a * c + e * s, y + b, z + e * c - a * s];
      const a = corner(-w/2,-h/2,-d/2), b = corner(w/2,-h/2,-d/2);
      const c1 = corner(w/2,h/2,-d/2), d1 = corner(-w/2,h/2,-d/2);
      const e = corner(-w/2,-h/2,d/2), f = corner(w/2,-h/2,d/2);
      const g = corner(w/2,h/2,d/2), j = corner(-w/2,h/2,d/2);
      this.quad(b,a,d1,c1,color,material); this.quad(e,f,g,j,color,material);
      this.quad(a,e,j,d1,color,material); this.quad(f,b,c1,g,color,material);
      this.quad(d1,j,g,c1,color,material); this.quad(a,b,f,e,color,material);
    }

    beam(a, b, width, height, color, material = 0) {
      const direction = unit(sub(b, a));
      const right = scale(unit(cross([0, 1, 0], direction)), width / 2);
      const up = scale(unit(cross(direction, right)), height / 2);
      const edges = p => [sub(sub(p,right),up), sub(add(p,right),up), add(add(p,right),up), add(sub(p,right),up)];
      const x = edges(a), y = edges(b);
      for (let i = 0; i < 4; i++) this.quad(x[i], x[(i+1)%4], y[(i+1)%4], y[i], color, material);
    }
  }

  function makeWheel() {
    const g = new Geometry();
    const tire = rgb(0x262927), tread = rgb(0x30332f), rim = rgb(0x90999c), dark = rgb(0x393e3e);
    const rings = [[-.23,.28],[-.215,.405],[-.178,.487],[-.112,.514],[.137,.514],[.193,.487],[.219,.424],[.224,.302],[.209,.281]];
    const p = (x, r, a) => [x,r*Math.sin(a),r*Math.cos(a)];
    const n = (a,v) => unit([v[0],v[1]*Math.sin(a),v[1]*Math.cos(a)]);
    for (let j = 0; j < rings.length - 1; j++) {
      const [x,r] = rings[j], [nextX,nextR] = rings[j+1];
      const surface = j === 3 ? tread : tire;
      const normal = [r-nextR,nextX-x];
      for (let i = 0; i < 56; i++) {
        const a = i*Math.PI/28, b = (i+1)*Math.PI/28;
        const pa = p(x,r,a), pb = p(x,r,b), pc = p(nextX,nextR,b), pd = p(nextX,nextR,a);
        const na = n(a,normal), nb = n(b,normal);
        g.triangle(pa,pb,pc,surface,7,[na,nb,nb]); g.triangle(pa,pc,pd,surface,7,[na,nb,na]);
      }
    }
    for (let i = 0; i < 44; i++) {
      const a = i*Math.PI/22, b = (i+1)*Math.PI/22;
      g.quad(p(.219,.300,a),p(.219,.300,b),p(.159,.244,b),p(.159,.244,a),rim,5,[1,0,0]);
      g.quad(p(.159,.244,a),p(.159,.244,b),p(.195,.12,b),p(.195,.12,a),dark,5,[1,0,0]);
      g.triangle(p(.219,.121,a),p(.219,.121,b),[.229,0,0],rim,5,[1,0,0]);
    }
    for (let i = 0; i < 10; i++) {
      const a = i*Math.PI/5;
      const [,y,z] = p(0,.16,a);
      g.box(.209,y,z,.044,.038,.038,rim,5);
    }
    return g;
  }

function makeSedan() {
  const g=new Geometry();
  const paint=rgb(0x236db1), darkBlue=rgb(0x164977), shadowBlue=rgb(0x213b55);
  const trim=rgb(0x8e9fa3), black=rgb(0x1a2024), glass=rgb(0x233a49);
  const ring=(y,z,width) => [[-width*.94,y-.23,z],[-width,y+.03,z],[-width*.93,y+.23,z],[-width*.70,y+.28,z],
                            [width*.70,y+.28,z],[width*.93,y+.23,z],[width,y+.03,z],[width*.94,y-.23,z]];
  const slices=[[-2.37,.685,.81],[-2.21,.675,.902],[-1.55,.655,.944],[-.70,.635,.939],
                 [.64,.635,.914],[1.42,.638,.925],[1.96,.635,.905],[2.27,.598,.836],[2.34,.548,.741]];
  for(let j=0;j<slices.length-1;j++) {
    const [z,y,w]=slices[j], [z2,y2,w2]=slices[j+1];
    const a=ring(y,z,w), b=ring(y2,z2,w2);
    for(let i=0;i<a.length;i++) {
      const k=(i+1)%a.length;
      g.quad(a[i],b[i],b[k],a[k],i===7?black:paint,i===7?0:10);
    }
  }
  for(const [z,y,w] of [slices[0],slices.at(-1)]) {
    const points=ring(y,z,w);
    for(let i=0;i<points.length;i++) g.triangle(points[i],points[(i+1)%points.length],[0,y,z],darkBlue,5,[0,0,Math.sign(z)]);
  }
  const wing=(x,y,z)=>[x,y,z];
  const roofFrontL=wing(-.624,1.46,.431), roofFrontR=wing(.624,1.46,.431);
  const roofRearL=wing(-.626,1.464,-.609), roofRearR=wing(.626,1.464,-.609);
  g.quad(roofFrontL,roofRearL,roofRearR,roofFrontR,paint,10,normalUp);
  g.quad([-.762,.941,1.238],[.762,.941,1.238],roofFrontR,roofFrontL,black,0);
  g.quad([-.711,.984,1.175],[.711,.984,1.175],[.588,1.419,.492],[-.588,1.419,.492],glass,4);
  g.quad([.749,.927,-1.481],[-.749,.927,-1.481],roofRearL,roofRearR,black,0);
  g.quad([.698,.966,-1.409],[-.698,.966,-1.409],[-.586,1.426,-.658],[.586,1.426,-.658],glass,4);
  g.quad([-.69,.907,-1.48],[-.71,.904,1.25],[.71,.904,1.25],[.69,.907,-1.48],shadowBlue);
  for(const side of [-1,1]) {
    const m=(x,y,z)=>[side*x,y,z];
    const n=[side,.2,0];
    g.quad(m(.831,.906,-1.484),m(.826,.899,1.235),m(.624,1.46,.431),m(.626,1.464,-.609),paint,10,n);
    g.quad(m(.828,.955,-1.265),m(.807,.947,1.035),m(.643,1.429,.415),m(.651,1.432,-.576),glass,4,n);
    g.quad(m(.804,.945,-.381),m(.795,.948,-.278),m(.647,1.431,-.278),m(.647,1.431,-.381),black,5,n);
    g.beam(m(.836,.939,-1.30),m(.818,.933,1.089),.018,.019,trim,5);
    g.box(side*.923,.814,.102,.023,.034,.164,shadowBlue,5);
    g.box(side*.939,.813,-.991,.023,.034,.16,shadowBlue,5);
    g.beam(m(.938,.64,-.298),m(.924,.83,-.325),.008,.008,shadowBlue);
    g.beam(m(.826,.991,.87),m(1.001,1.001,.87),.040,.037,black);
    g.box(side*1.053,1.007,.858,.184,.102,.167,paint,10,side*.19);
    g.box(side*1.051,1.007,.762,.147,.072,.012,glass,4);
    g.quad(m(.395,.681,2.333),m(.743,.645,2.307),m(.839,.767,2.164),m(.476,.829,2.241),rgb(0xe5ece9),6,[0,.29,1]);
    g.quad(m(.486,.737,2.363),m(.74,.706,2.313),m(.801,.756,2.230),m(.491,.783,2.286),rgb(0xfbfcf3),6,[0,.29,1]);
    g.quad(m(.42,.68,-2.385),m(.8,.637,-2.322),m(.864,.78,-2.191),m(.471,.814,-2.365),rgb(0xb62c20),6,[0,.2,-1]);
    g.quad(m(.48,.734,-2.392),m(.763,.708,-2.331),m(.791,.75,-2.299),m(.48,.765,-2.386),rgb(0xf45c4b),6,[0,.2,-1]);
    for(const axle of [-axleZ,axleZ]) {
      for(let i=0;i<18;i++) {
        const a=.07+i*(Math.PI-.14)/18, b=a+(Math.PI-.14)/18;
        const p=(angle,r,x)=>m(x,.323+Math.sin(angle)*r,axle+Math.cos(angle)*r);
        g.quad(p(a,.32,.949),p(b,.32,.949),p(b,.357,.950),p(a,.357,.950),black,0,[side,0,0]);
      }
    }
  }
  g.box(0,.537,2.342,.738,.186,.043,black,5);
  for(let y=.46;y<.64;y+=.043) g.box(0,y,2.374,.716,.011,.011,trim,5);
  g.box(0,.45,-2.372,1.11,.094,.056,black,5);
  g.box(0,.643,-2.374,.54,.134,.039,black,5);
  g.quad([.255,.590,-2.398],[-.255,.590,-2.398],[-.255,.696,-2.398],[.255,.696,-2.398],rgb(0xffffff),8,[0,0,-1]);
  g.box(0,.525,2.397,.515,.117,.022,black,5);
  g.quad([-.246,.474,2.413],[.246,.474,2.413],[.246,.579,2.413],[-.246,.579,2.413],rgb(0xffffff),8,[0,0,1]);
  g.box(0,.823,-2.377,.117,.029,.016,trim,5);
  g.box(0,.864,2.294,.095,.016,.065,trim,5);
  return g;
}

  const meshVertex = `#version 300 es
    layout(location=0) in vec3 aPoint;
    layout(location=1) in vec3 aNormal;
    layout(location=2) in vec3 aColor;
    layout(location=3) in float aMaterial;
    layout(location=4) in vec2 aUv;
    uniform mat4 model, viewProj, sunViewProj;
    out vec3 vWorld, vNormal, vColor, vLocal;
    out vec4 vSun;
    out vec2 vUv;
    flat out int vMaterial;
    void main() {
      vec4 p = model*vec4(aPoint,1.0);
      vWorld=p.xyz; vLocal=aPoint; vNormal=mat3(model)*aNormal;
      vSun=sunViewProj*p; vColor=aColor; vUv=aUv; vMaterial=int(aMaterial+.5);
      gl_Position=viewProj*p;
    }`;

  const meshFragment = `#version 300 es
    precision highp float;
    in vec3 vWorld,vLocal,vNormal,vColor;
    in vec4 vSun;
    in vec2 vUv;
    flat in int vMaterial;
    uniform vec3 eye, sun, vehiclePaint;
    uniform sampler2D shadowMap, gateSign;
    out vec4 outputColor;

    float hash(vec2 p) {
      vec3 h=fract(vec3(p.xyx)*.1031);
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float grain(vec2 p) {
      vec2 f=fract(p), i=floor(p), u=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
    }
    float stone(vec2 p) {
      vec2 cell=floor(p), f=fract(p);
      float base=hash(cell), angle=base*6.283;
      vec2 center=vec2(.5)+.16*vec2(cos(angle),sin(angle));
      vec2 d=f-center;
      vec2 q=vec2(d.x*cos(angle)+d.y*sin(angle),d.y*cos(angle)-d.x*sin(angle));
      float edge=1.0-smoothstep(.32,.53,length(q*vec2(1.0,1.52)));
      return mix(.68,.84+base*.45+.20*q.y,edge);
    }
    float shade(float facing) {
      vec3 p=vSun.xyz/vSun.w*.5+.5;
      if (p.x<.005 || p.y<.005 || p.x>.995 || p.y>.995 || p.z>1.0) return 1.0;
      float bias=mix(.00112,.00049,max(facing,0.0));
      float light=0.0;
      vec2 texel=1.0/vec2(textureSize(shadowMap,0));
      for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) {
        float depth=texture(shadowMap,p.xy+vec2(x,y)*texel*1.16).r;
        light+=step(p.z-bias,depth);
      }
      return light/9.0;
    }
    void main() {
      vec3 n=normalize(vNormal), look=normalize(eye-vWorld);
      float facing=dot(n,sun), lit=shade(facing), d=distance(eye,vWorld);
      float direct=max(facing,0.0) * lit;
      float ambient=.53+.17*n.y;
      vec3 color=(vMaterial==10 || vMaterial==11) ? vehiclePaint : vColor;
      vec2 ground=vWorld.xz;
      float crisp=1.0-smoothstep(19.0,105.0,d);
      if (vMaterial==1) {
        float slope=1.0-max(0.0,n.y);
        float broad=grain(ground*.075), streak=grain(vec2(vWorld.x*.31+vWorld.y*.33,vWorld.z*.12));
        float detail=grain(ground*1.45), blades=grain(ground*6.0);
        color=mix(color,vec3(.50,.445,.335),smoothstep(.15,.52,slope)*.62);
        color*=.77+.21*broad+.15*streak+.19*detail+.14*blades*crisp;
      } else if (vMaterial==2) {
        float flecks=grain(ground*64.0), aggregate=grain(ground*12.0);
        float ruts=grain(ground*vec2(1.3,.064));
        color*=.91+.16*ruts+.115*aggregate*crisp+.07*flecks*crisp;
      } else if (vMaterial==3) {
        float pebbles=stone(ground*17.0+grain(ground*6.4)*.26);
        color*=mix(1.0,.54*pebbles+.27*grain(ground*35.0)+.38,crisp)+.16*(grain(ground*1.4)-.5);
      } else if (vMaterial==7) {
        float a=atan(vLocal.y,vLocal.z), radius=length(vLocal.yz);
        float grooves=1.0-smoothstep(.04,.16,abs(fract(a*10.18+floor(vLocal.x*20.0)*.23)-.5));
        float ribs=smoothstep(.85,.98,sin(vLocal.x*94.0));
        color*=.91+.16*grain(vec2(a*9.0,radius*119.0))-.27*(grooves*.8+ribs*.35)*smoothstep(.475,.511,radius);
      } else if (vMaterial==8) {
        color=texture(gateSign,vUv).rgb;
      } else if (vMaterial==9) {
        float panel=grain(vec2(vLocal.z*.36,vLocal.y*4.9));
        float runoff=grain(vec2(vLocal.z*15.5,vLocal.y*.78));
        color*=.92+.095*panel+.065*runoff;
      }

      vec3 result=color*(vec3(.96,.996,1.06)*ambient+direct*vec3(.55,.52,.46));
      float shine=max(0.0,dot(normalize(sun+look),n));
      if (vMaterial==5 || vMaterial==9 || vMaterial==10) {
        result+=vec3(.83,.87,.90)*pow(shine,vMaterial==5?27.0:36.0)*lit*(vMaterial==5?.28:vMaterial==10?.31:.095);
        result+=vec3(.37,.46,.55)*pow(1.0-max(dot(n,look),0.0),3.0)*.16;
      }
      if(vMaterial==4) {
        float reflectance=.16+.48*pow(1.0-max(dot(n,look),0.0),2.65);
        vec3 bounce=reflect(-look,n);
        vec3 horizon=mix(vec3(.065,.083,.081),vec3(.42,.56,.66),smoothstep(-.15,.43,bounce.y));
        result=mix(color*.59,horizon,reflectance)+.18*pow(shine,32.0)*lit;
      }
      if(vMaterial==6) result=max(result,color*.88);
      if(vMaterial==11) result=color;
      float fog=1.0-exp(-pow(d*.0019,1.24));
      outputColor=vec4(mix(result,vec3(.625,.718,.769),fog),1.0);
    }`;

  const depthVertex = `#version 300 es
    layout(location=0) in vec3 aPoint;
    uniform mat4 model,viewProj;
    void main(){ gl_Position=viewProj*model*vec4(aPoint,1.0); }`;
  const depthFragment = `#version 300 es
    precision mediump float;
    void main(){}`;

  const skyVertex = `#version 300 es
    out vec2 uv;
    void main(){
      vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      uv=p*2.0-1.0; gl_Position=vec4(uv,0.0,1.0);
    }`;
  const skyFragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform vec3 forward,right,up,sun;
    uniform vec2 aperture;
    out vec4 outputColor;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p), u=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
    }
    void main(){
      vec3 dir=normalize(forward+right*uv.x*aperture.x+up*uv.y*aperture.y);
      float height=max(dir.y,0.0);
      vec3 color=mix(vec3(.705,.784,.826),vec3(.341,.552,.731),pow(height,.50));
      vec2 p=dir.xz/max(.20,dir.y+.20)*2.4+vec2(7.0,2.0);
      float cloud=noise(p)*.53+noise(p*2.08)*.27+noise(p*4.4)*.13+noise(p*8.5)*.07;
      color=mix(color,vec3(.878,.902,.886),smoothstep(.50,.77,cloud)*smoothstep(.02,.31,height)*.50);
      color+=vec3(.14,.105,.055)*pow(max(dot(dir,sun),0.0),19.0);
      outputColor=vec4(color,1.0);
    }`;


  const paint = [0x2879ad,0xb18d79,0xb1b9b2].map(rgb);
  const sunDirection = unit([-0.46,.81,-.36]);
  const stopZ = -12.5;
  const wireZ = -12.7;
  const laneX = 2.55;
  const up = [0,1,0];
  const identityMatrix = modelMatrix([0,0,0]);

  function scaleModel(point, yaw, spin, factor) {
    const matrix = modelMatrix(point,yaw,spin);
    for (let i=0;i<12;i++) matrix[i] *= factor;
    return matrix;
  }

  function putSurface(g, x0, x1, z0, z1, y, color, material) {
    g.quad([x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0],color,material,up);
  }

  function asphalt(g, cutaway) {
    const gray=rgb(0x555c61), white=rgb(0xe2e3d9), yellow=rgb(0xdac27c);
    putSurface(g,-74,74,-7.25,7.25,.01,gray,2);
    putSurface(g,-7.3,7.3,7.25,80,.01,gray,2);
    if (cutaway) {
      const left=.57,right=4.57,front=-10.52,back=-15.28;
      putSurface(g,-7.3,left,-83,-7.25,.01,gray,2);
      putSurface(g,right,7.3,-83,-7.25,.01,gray,2);
      putSurface(g,left,right,-83,back,.01,gray,2);
      putSurface(g,left,right,front,-7.25,.01,gray,2);
      g.box(laneX,-.52,wireZ,4.02,.055,4.76,rgb(0x463a34),3);
      for (const z of [back,front]) {
        g.box(laneX,-.062,z,4.02,.147,.036,rgb(0x3c4143),3);
        g.box(laneX,-.215,z,4.02,.15,.036,rgb(0x8d7c67),3);
        g.box(laneX,-.40,z,4.02,.22,.036,rgb(0x695441),3);
      }
      for (const x of [left,right]) {
        g.box(x,-.062,wireZ,.034,.147,4.76,rgb(0x3c4143),3);
        g.box(x,-.215,wireZ,.034,.15,4.76,rgb(0x8d7c67),3);
        g.box(x,-.40,wireZ,.034,.22,4.76,rgb(0x695441),3);
      }
    } else putSurface(g,-7.3,7.3,-83,-7.25,.01,gray,2);

    for (const direction of [-1,1]) {
      const a=direction===1?7.25:-80,b=direction===1?80:-7.25;
      for (const side of [-1,1]) {
        putSurface(g,side*6.82-.048,side*6.82+.048,a,b,.025,white,0);
        putSurface(g,a,b,side*6.83-.048,side*6.83+.048,.026,white,0);
      }
      for (let p=11;p<76;p+=7) {
        const from=Math.min(direction*p,direction*(p+3.4)), to=Math.max(direction*p,direction*(p+3.4));
        if (!cutaway || from>-10 || to<-16) putSurface(g,-.055,.055,from,to,.025,yellow,0);
        putSurface(g,from,to,-.055,.055,.026,yellow,0);
      }
      const stop=direction*9.4;
      putSurface(g,direction===1?-6.76:.15,direction===1?-.15:6.76,stop-.11,stop+.11,.028,white,0);
      putSurface(g,stop-.11,stop+.11,direction===1?.15:-6.76,direction===1?6.76:-.15,.028,white,0);
      for (let mark=-6.38;mark<6.6;mark+=1.06) {
        const z=direction*8.30;
        putSurface(g,mark,mark+.51,z-.43,z+.43,.028,white,0);
        putSurface(g,z-.43,z+.43,mark,mark+.51,.028,white,0);
      }
    }
  }

  function trafficPole(g, x, z, yaw) {
    const post=rgb(0x637777), rim=rgb(0x39464a), dark=rgb(0x161e23);
    g.box(x,1.97,z,.129,3.94,.129,post,5);
    g.box(x,.12,z,.38,.24,.37,rgb(0xaeb3aa),3);
    g.box(x,3.70,z,.54,1.09,.4,dark,5,yaw);
    const forward=[Math.sin(yaw),0,Math.cos(yaw)];
    for(const y of [4.02,3.70,3.38]) {
      const p=add([x,y,z],scale(forward,.22));
      g.box(p[0],p[1]+.096,p[2],.41,.066,.146,rim,5,yaw);
    }
  }

  function city(cutaway) {
    const g=new Geometry(), random=randomGenerator(3725);
    const concrete=rgb(0xb6b5a8), grass=rgb(0x687c59), curb=rgb(0xa2a9a3);
    putSurface(g,-170,170,-155,168,-.559,rgb(0x626f54),1);
    asphalt(g,cutaway);
    for(const side of [-1,1]) for(const end of [-1,1]) {
      const x0=side*7.43,x1=side*75,z0=end*7.43,z1=end*82;
      putSurface(g,Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),-.05,grass,1);
      const x=side*8.38,z=end*8.45;
      g.box(x,.085,end*45,1.85,.21,73,concrete,9);
      g.box(side*40,.085,z,61,.21,1.88,concrete,9);
      g.box(side*7.36,.098,end*44.50,.22,.28,73,curb,9);
      g.box(side*42,.098,end*7.39,69,.28,.22,curb,9);
      for(let i=0;i<5;i++) {
        const tx=side*(11+random()*10), tz=end*(14+i*11+random()*5), height=3+random()*4.5;
        g.box(tx,height*.26,tz,.18,height*.51,.20,rgb(0x504b3b));
        for(let j=0;j<4;j++) {
          const radius=(.70+height*.12)*(1-j*.15), level=height*(.30+j*.15);
          const color=rgb([0x455e42,0x56714c,0x657e53,0x567748][j]);
          for(let f=0; f<8; f++) {
            const a=f*Math.PI/4, b=(f+1)*Math.PI/4;
            g.triangle([tx+Math.cos(a)*radius,level,tz+Math.sin(a)*radius],[tx+.2,level+height*.4,tz],[tx+Math.cos(b)*radius,level,tz+Math.sin(b)*radius],color,1);
          }
        }
      }
      for(let i=0;i<4;i++) {
        const px=side*(24+i*11+random()*4), pz=end*(22+random()*35), depth=5+random()*9, w=7+random()*9, h=5+random()*13;
        const tint=rgb([0x7c878b,0x928778,0xa8a19a,0x737f85][i]);
        g.box(px,h*.5,pz,w,h,depth,tint,9);
        g.box(px,h+.18,pz,w+.35,.32,depth+.35,rgb(0x697477),5);
        g.box(px-w*.22,h+.60,pz+depth*.12,w*.31,.83,depth*.33,rgb(0x757c7c),9);
        const front=pz-end*(depth*.5+.022);
        for(let y=1.37;y<h-.65;y+=1.50) for(let dx=-w*.35;dx<w*.37;dx+=1.73) {
          g.box(px+dx,y,front,1.04,.86,.062,rgb(0x394f59),4);
          g.box(px+dx,y-.485,front,.115+1.04,.055,.145,rgb(0xb4b2a6),5);
        }
        const sideWall=px-side*(w*.5+.033);
        for(let y=1.37;y<h-.65;y+=1.50) for(let dz=-depth*.36;dz<depth*.39;dz+=1.73) {
          g.box(sideWall,y,pz+dz,.075,.86,1.05,rgb(0x43545c),4);
        }
      }
    }
    trafficPole(g,6.34,-7.66,Math.PI);
    trafficPole(g,-6.42,7.64,0);
    trafficPole(g,-7.62,-6.48,Math.PI*1.5);
    trafficPole(g,7.64,6.48,Math.PI*.5);
    return g;
  }

  function makeLamp() {
    const g=new Geometry(), r=.128;
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
      g.triangle([0,0,0],[Math.cos(a)*r,Math.sin(a)*r,0],[Math.cos(b)*r,Math.sin(b)*r,0],rgb(0xf2ece1),11,[0,0,1]);
    }
    return g;
  }

  function makeWire() {
    const g=new Geometry();
    const points=[[-1.39,-.32,-1.9],[1.4,-.32,-1.9],[1.4,-.32,1.9],[-1.39,-.32,1.9],[-1.39,-.32,-1.9]];
    for(let i=1;i<points.length;i++) g.beam(points[i-1],points[i],.072,.058,rgb(0xffa952),6);
    g.beam([1.4,-.32,-.36],[6.2,-.32,-.36],.065,.048,rgb(0xe58356),6);
    return g;
  }

  function makeFlux() {
    const g=new Geometry();
    for(let j=0;j<3;j++) {
      const radius=.42+j*.28;
      for(let i=0;i<29;i++) {
        const from=i*Math.PI/29,to=(i+1)*Math.PI/29;
        const p=(angle,z)=>[Math.cos(angle)*radius,Math.sin(angle)*radius*.56,z];
        g.quad(p(from,-.027),p(to,-.027),p(to,.027),p(from,.027),rgb(j===2?0x7ccdd5:0x82e8e1),6,[0,1,0]);
      }
    }
    return g;
  }

  function sceneState(time, spec) {
    const p=clamp(time,0,1), changing=spec.phase==="change";
    const state=spec.phase==="green"||(changing&&p>.56)?2:0;
    const sensor=spec.type==="sensor";
    let z=stopZ;
    if (spec.type==="street") z=spec.phase==="green"?mix(stopZ,14,smooth(0,.86,p)):mix(-31,stopZ,smooth(0,.78,p));
    if (spec.type==="signal"&&state===2) z=mix(stopZ,15,smooth(changing?.56:.25,1,p));
    const subjects=[[sensor?"cutaway":"city",identityMatrix,0],["car",modelMatrix([laneX,.04,z]),0]];
    for(const axle of [-1.36,1.36]) for(const side of [-1,1]) {
      subjects.push(["wheel",scaleModel([laneX+side*.82,.362,z+axle],side<0?Math.PI:0,side*z/.323,.629),0]);
    }
    const lights=[rgb(0xff4f42),rgb(0xf4b84e),rgb(0x7cf29c),rgb(0x353f3e),rgb(0x1c2825)];
    const poles=[[6.34,-7.66,Math.PI],[-6.42,7.64,0],[-7.62,-6.48,Math.PI*1.5],[7.64,6.48,Math.PI*.5]];
    poles.forEach(([x,pz,yaw],n)=>{
      const direction=[Math.sin(yaw),0,Math.cos(yaw)];
      const crossing=changing?(p<.35?2:p<.49?1:0):state===0?2:0;
      const on=n<2?state:crossing;
      for(let i=0;i<3;i++) {
        const point=add([x,4.02-i*.32,pz],scale(direction,.269));
        subjects.push(["lamp",modelMatrix(point,yaw),i===on?i:4]);
      }
    });
    if(sensor) {
      subjects.push(["wire",modelMatrix([laneX,0,wireZ]),0]);
      for(let i=0;i<5;i++) subjects.push(["flux",scaleModel([laneX,-.32,wireZ-1.46+i*.72],0,0,1.05+.13*Math.sin(p*18-i*.7)),0]);
    }
    let eye,target,fov;
    const angle=spec.angle;
    if(angle==="overhead"||spec.type==="street"&&angle==="wide") {
      const moving=spec.phase==="green"?p:0;
      eye=[mix(8,6,p),mix(31,29,p),-21+18*moving]; target=[1.4,0,-8.2+12*moving]; fov=54;
    } else if(sensor) {
      eye=[mix(-2.6,-3.8,p),mix(4.0,3.4,p),-19.7]; target=[2.34,.11,wireZ+.10]; fov=52;
    } else if(spec.type==="signal"||angle==="close") {
      eye=[mix(4.35,4.90,p),mix(3.0,3.2,p),mix(-14.2,-13.1,p)]; target=[5.95,3.17,-7.83]; fov=50;
    } else if(angle==="track") {
      eye=[laneX-4.8,2.6,z-9.6]; target=[laneX,.72,z+1.7]; fov=54;
    } else {
      eye=[mix(8.7,6.3,p),mix(2.15,3.2,p),z-mix(10.3,8.0,p)]; target=[2.35,mix(1.1,1.53,p),z+1.9]; fov=57;
    }
    return { subjects,lights,eye,target,fov,focus:[2,1,Math.max(-20,Math.min(6,z))] };
  }

  function init() {
    const canvas=new OffscreenCanvas(1,1), gl=canvas.getContext("webgl2",{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true});
    if (!gl) return null;
    function compile(kind,source) {
      const s=gl.createShader(kind); gl.shaderSource(s,source); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    function program(v,f,...labels) {
      const id=gl.createProgram();
      const vertex=compile(gl.VERTEX_SHADER,v), fragment=compile(gl.FRAGMENT_SHADER,f);
      gl.attachShader(id,vertex); gl.attachShader(id,fragment); gl.linkProgram(id);
      if(!gl.getProgramParameter(id,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
      gl.deleteShader(vertex); gl.deleteShader(fragment);
      return {id,u:Object.fromEntries(labels.map(label=>[label,gl.getUniformLocation(id,label)]))};
    }
    function buffer(g) {
      const vao=gl.createVertexArray(), vbo=gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.vertices),gl.STATIC_DRAW);
      [[3,0],[3,3],[3,6],[1,9],[2,10]].forEach(([size,offset],location)=>{
        gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location,size,gl.FLOAT,false,48,offset*4);
      });
      return {vao,count:g.vertices.length/12};
    }
    const store={city:buffer(city(false)),cutaway:buffer(city(true)),car:buffer(makeSedan()),wheel:buffer(makeWheel()),lamp:buffer(makeLamp()),wire:buffer(makeWire()),flux:buffer(makeFlux())};
    const color=program(meshVertex,meshFragment,"model","viewProj","sunViewProj","eye","sun","shadowMap","gateSign","vehiclePaint");
    const shade=program(depthVertex,depthFragment,"model","viewProj");
    const sky=program(skyVertex,skyFragment,"forward","right","up","sun","aperture");
    const mapSize=768, map=gl.createTexture(), shadow=gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,map);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,mapSize,mapSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadow); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return null;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([222,222,206,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);

    function draw(state,u,lit) {
      for(const [id,model,tint] of state.subjects) {
        const object=store[id]; if(!lit&&["flux","lamp"].includes(id)) continue;
        if(lit&&id==="car") gl.uniform3fv(u.vehiclePaint,paint[tint]);
        if(lit&&id==="lamp") gl.uniform3fv(u.vehiclePaint,state.lights[tint]);
        gl.uniformMatrix4fv(u.model,false,model); gl.bindVertexArray(object.vao); gl.drawArrays(gl.TRIANGLES,0,object.count);
      }
    }

    return (width,height,t,spec)=>{
      if(canvas.width!==width||canvas.height!==height) {canvas.width=width;canvas.height=height;}
      const state=sceneState(t,spec), camera=cameraFrame(state.eye,state.target), aperture=Math.tan(state.fov*Math.PI/360);
      const view=multiply(perspective(state.fov*Math.PI/180,width/height,.25,350),camera.view);
      const light=cameraFrame(add(state.focus,scale(sunDirection,58)),state.focus), lightView=multiply(ortho(29,1,113),light.view);
      gl.bindFramebuffer(gl.FRAMEBUFFER,shadow); gl.viewport(0,0,mapSize,mapSize); gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2,2);
      gl.useProgram(shade.id); gl.uniformMatrix4fv(shade.u.viewProj,false,lightView); draw(state,shade.u,false);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,width,height); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(sky.id); gl.bindVertexArray(null);
      gl.uniform2f(sky.u.aperture,aperture*width/height,aperture); gl.uniform3fv(sky.u.sun,sunDirection);
      for(const axis of ["forward","right","up"]) gl.uniform3fv(sky.u[axis],camera[axis]);
      gl.drawArrays(gl.TRIANGLES,0,3); gl.enable(gl.DEPTH_TEST);
      gl.useProgram(color.id); const u=color.u;
      gl.uniformMatrix4fv(u.viewProj,false,view); gl.uniformMatrix4fv(u.sunViewProj,false,lightView);
      gl.uniform3fv(u.eye,state.eye); gl.uniform3fv(u.sun,sunDirection); gl.uniform1i(u.shadowMap,0); gl.uniform1i(u.gateSign,1);
      draw(state,u,true);
      return canvas;
    };
  }

  let renderer;
  self.turonRoadFrame=(w,h,t,spec)=>{
    if(renderer===undefined) {
      try { renderer=init(); } catch(error) { console.error("Turon Studio 3D",error); renderer=null; }
    }
    return renderer?.(w,h,t,spec) || null;
  };
})();
