(function () {
  const themes = {
    amber: ["#121927", "#262d3a", "#f5be6a", "#e6a463"],
    cyan: ["#0b1a23", "#1a343c", "#80e6de", "#61b4cb"],
    rose: ["#211723", "#3a283a", "#ffc0bd", "#ed927e"],
    lime: ["#101f20", "#26352d", "#cde781", "#8ec7a2"]
  };
  const clamp = (value, max = 1) => Math.max(0, Math.min(max, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const eased = t => 1 - Math.pow(1 - clamp(t), 3);
  const ink = "#f7f4eb";
  const soft = "#b9c5c7";
  const white = "rgba(243,251,249,.17)";

  function rounded(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function line(ctx, a, b, color, width = 1) {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }

  function text(ctx, value, x, y, size, color = ink, opts = {}) {
    const { align = "left", max = Infinity, weight = 720 } = opts;
    const font = height => `${weight} ${height}px Arial, sans-serif`;
    ctx.font = font(size);
    const width = ctx.measureText(String(value)).width;
    if (width > max) ctx.font = font(size * max / width);
    ctx.fillStyle = color; ctx.textBaseline = "middle"; ctx.textAlign = align;
    ctx.fillText(String(value), x, y);
  }

  function title(ctx, K, headline) {
    if (!headline) return;
    const { W, H } = K, portrait = H > W, limit = W * .82, scale = portrait ? W / 1080 : H / 1080;
    const size = (portrait ? 74 : 72) * scale;
    ctx.font = `800 ${size}px Arial, sans-serif`;
    const rows = headline.split(/\s+/).reduce((lines, word) => {
      const last = lines.at(-1);
      if (last && ctx.measureText(`${last} ${word}`).width < limit) lines[lines.length - 1] += ` ${word}`;
      else lines.push(word);
      return lines;
    }, []);
    const visible = rows.length <= 2 ? rows : [rows[0], rows.slice(1).join(" ")];
    const enter = eased(K.t / .42);
    ctx.save(); ctx.globalAlpha = enter;
    visible.forEach((row, i) => text(ctx, row, W * .09, H * .139 + i * size * 1.07 + (1 - enter) * 22 * scale, size, ink, { max: limit, weight: 800 }));
    ctx.restore();
  }

  function background(ctx, K, theme, kind) {
    const { W, H } = K, [base, raised, accent] = theme;
    const g = ctx.createLinearGradient(0, H, W, 0);
    g.addColorStop(0, base); g.addColorStop(.7, raised); g.addColorStop(1, base);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const drift = Math.sin(K.p * 2.4) * W * .028;
    const glow = ctx.createRadialGradient(W * .8 + drift, H * .34, 0, W * .8 + drift, H * .34, W * .79);
    glow.addColorStop(0, `${accent}22`); glow.addColorStop(1, `${accent}00`);
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    if (kind === "route") {
      ctx.save(); ctx.lineWidth = Math.min(W,H)*.0015;
      for (let ring = 0; ring < 14; ring++) {
        const r = W * (.058 + ring * .055);
        ctx.beginPath();
        for (let n = 0; n <= 70; n++) {
          const a = n * Math.PI / 35, bend = 1 + .11 * Math.sin(3 * a + ring * .29) + .13 * Math.cos(2 * a + K.p * .2);
          const x = W * .73 + Math.cos(a) * r * bend + drift, y = H * .57 + Math.sin(a) * r * bend * .86;
          if (n) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.strokeStyle = "rgba(188,222,207,.105)"; ctx.stroke();
      }
      ctx.restore();
    }
  }

  function dots(ctx, points, active, color, r) {
    points.forEach(([x, y], i) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = active < i ? "#354451" : color; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r * .43, 0, Math.PI * 2);
      ctx.fillStyle = active < i ? soft : "#121b24"; ctx.fill();
    });
  }

  function process(ctx, K, spec, theme) {
    const { W, H } = K, portrait = H > W, s = Math.min(W, H), accent = theme[2];
    const rows = spec.items.length ? spec.items : spec.headline.split(/\s*→\s*/).filter(Boolean).map(label => ({ label }));
    if (rows.length < 2) return typography(ctx, K, spec, theme);
    const spacing = Math.min(H * .145, H * .48 / rows.length);
    const points = rows.map((_, i) => portrait ? [W * .238, H * .32 + i * spacing] : [mix(W * .13, W * .87, i / Math.max(1, rows.length-1)), H * .49]);
    const reveal = eased(K.p * 1.3) * (rows.length - 1);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      line(ctx, a, b, white, s * .003);
      const adv = clamp(reveal - i + 1);
      line(ctx, a, [mix(a[0], b[0], adv), mix(a[1], b[1], adv)], accent, s * .004);
    }
    dots(ctx, points, reveal + .45, accent, s * .018);
    rows.forEach((item, i) => {
      const [x, y] = points[i], align = portrait ? "left" : "center";
      ctx.save(); ctx.globalAlpha = .36 + .64 * clamp(reveal - i + 1);
      text(ctx, item.label, x + (portrait ? W * .071 : 0), y + (portrait ? 0 : H * .071), s * .037, ink, { align, max: portrait ? W * .62 : W * .77 / rows.length });
      if (item.detail) text(ctx, item.detail, x + (portrait ? W * .071 : 0), y + (portrait ? H * .023 : H * .11), s * .024, soft, { align, max: portrait ? W * .61 : W * .77 / rows.length });
      ctx.restore();
    });
  }

  function comparison(ctx, K, spec, theme) {
    const rows = spec.items.filter(item => typeof item.value === "number");
    if (rows.length < 2) return process(ctx, K, spec, theme);
    const { W, H } = K, s = Math.min(W,H), left = W * .11, barW = W * .62, y0 = H * .32;
    const lo = Math.min(0, ...rows.map(item=>item.value)), hi = Math.max(0, ...rows.map(item=>item.value));
    const range = Math.max(1e-6, hi - lo), origin = left + barW * (-lo / range);
    const gap = Math.min(H * .13, H * .48 / rows.length);
    rows.forEach((item, row) => {
      const y = y0 + row * gap, progress = eased(K.p * 1.6 - row * .12), dx = item.value / range * barW * progress;
      text(ctx, item.label, left, y, .032 * s, ink, { max: W * .61 });
      rounded(ctx, left, y + .027 * H, barW, .023 * H, .008 * H, white);
      if (Math.abs(dx) >= 1) rounded(ctx, Math.min(origin, origin + dx), y + .027 * H, Math.abs(dx), .023 * H, .008 * H, row % 2 ? theme[3] : theme[2]);
      const value = (Number((item.value * progress).toPrecision(4))).toLocaleString("en-US");
      text(ctx, `${value}${spec.unit ? ` ${spec.unit}` : ""}`, W*.89, y + .038 * H, .039 * s, theme[2], { align: "right", max: W * .145 });
    });
  }

  function route(ctx, K, spec, theme) {
    if (spec.items.length < 2) return typography(ctx, K, spec, theme);
    const { W, H } = K, s = Math.min(W,H), portrait = H > W;
    const shapes = [[.16,.68],[.32,.58],[.47,.655],[.60,.47],[.74,.52],[.84,.33]];
    if (portrait) for (let i = 0; i < shapes.length; i++) shapes[i] = [mix(.24,.76,Math.sin(i * 1.17) * .34+.5), mix(.70,.32,i/5)];
    const points=spec.items.map((_,i)=>shapes[Math.round(i*5/(spec.items.length-1))].map((x,axis)=>x*(axis?H:W)));
    const path = (segment, progress) => {
      const a = points[segment], b = points[segment+1];
      return [mix(a[0], b[0], progress), mix(a[1], b[1], progress) - H*.022*Math.sin(Math.PI*progress)];
    };
    const moving = eased(K.p*1.12)*(points.length-1);
    ctx.lineJoin = ctx.lineCap = "round";
    for (let i=0; i<points.length-1; i++) {
      const stroke = (until, color, width) => {
        ctx.beginPath(); ctx.moveTo(...path(i,0));
        for(let j=1; j<=18; j++) ctx.lineTo(...path(i,j/18*until));
        ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
      };
      stroke(1,white,s*.006); stroke(clamp(moving-i),theme[2],s*.005);
    }
    dots(ctx, points, moving + .15, theme[2], s*.015);
    spec.items.forEach((item,i)=>{
      const [x,y]=points[i];
      text(ctx,item.label,x,y-H*.033,s*.035,ink,{align:"center",max:W*(portrait?.46:.20)});
    });
  }

  function timeline(ctx, K, spec, theme) {
    if (!spec.items.length) return typography(ctx, K, spec, theme);
    const { W, H }=K, s=Math.min(W,H), portrait=H>W, x=portrait?W*.18:W*.29, duration=Math.min(.103,.50/spec.items.length);
    const points=spec.items.map((_,index)=>[x,H*(.30+index*duration)]);
    line(ctx,points[0],points.at(-1),white,s*.003);
    dots(ctx,points,eased(K.p*1.45)*spec.items.length,theme[2],s*.012);
    spec.items.forEach((item,i)=>{
      const show = eased(K.p*1.8-i*.12), [px,py]=points[i];
      ctx.save(); ctx.globalAlpha=show;
      text(ctx,item.label,px+W*.05,py-H*.010,s*.039,theme[2],{max:W*.62});
      if(item.detail) text(ctx,item.detail,px+W*.05,py+H*.022,s*.028,ink,{max:W*.65});
      ctx.restore();
    });
  }

  function typography(ctx,K,spec,theme) {
    const { W,H }=K, s=Math.min(W,H), headline=spec.headline || spec.items[0]?.label || "";
    const chunks=headline.split(/\s+/), center=H*.48;
    const halves=chunks.length>4 ? [chunks.slice(0,Math.ceil(chunks.length/2)).join(" "),chunks.slice(Math.ceil(chunks.length/2)).join(" ")] : [headline];
    const enter=eased(K.t/.58);
    ctx.save(); ctx.globalAlpha=enter;
    halves.forEach((phrase,i)=>text(ctx,phrase,W*.50,center+(i-(halves.length-1)/2)*s*.113+(1-enter)*H*.07,s*.096,i?theme[2]:ink,{align:"center",max:W*.83,weight:800}));
    const sw=W*.18*eased((K.t-.25)/.53);
    line(ctx,[W*.5-sw/2,center+s*.142],[W*.5+sw/2,center+s*.142],theme[2],s*.006);
    ctx.restore();
  }

  function road(ctx, K, spec, theme) {
    const frame=self.turonRoadFrame?.(K.W, K.H, K.p, spec);
    if (!frame) {
      const fallback = {...spec, headline: spec.headline || (spec.type === "sensor" ? "Asfalt ostidagi sensor" : "Chorraha"), items:[{label:"Mashina"},{label:"Datchik"},{label:"Svetofor"}]};
      return process(ctx,K,fallback,theme);
    }
    ctx.drawImage(frame,0,0,K.W,K.H);
    if(!spec.headline) return;
    const s=Math.min(K.W,K.H), x=K.W*.07,y=K.H*.079, f=s*.036;
    ctx.save();
    ctx.font=`760 ${f}px Arial, sans-serif`;
    const width=Math.min(K.W*.86,ctx.measureText(spec.headline).width+s*.054);
    rounded(ctx,x,y,width,s*.067,s*.018,"rgba(13,22,28,.92)");
    text(ctx,spec.headline,x+s*.025,y+s*.035,f,theme[2],{max:width-s*.048});
    ctx.restore();
  }

  const renderers={process,comparison,route,timeline,title:typography,street:road,sensor:road,signal:road};
  self.addStudio = (K, ctx) => {
    K.studio=spec=>{
      const theme=themes[spec?.look] || themes.amber;
      const type=spec?.type, renderer=Object.hasOwn(renderers,type)?renderers[type]:typography;
      const normalized={...spec,items:Array.isArray(spec?.items)?spec.items.slice(0,6):[]};
      background(ctx,K,theme,type);
      if(["process","comparison","route","timeline"].includes(type)) title(ctx,K,normalized.headline);
      renderer(ctx,K,normalized,theme);
    };
  };
})();
