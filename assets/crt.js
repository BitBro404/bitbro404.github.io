// Pantalla de fósforo detrás de la página: lluvia de código, vidrio curvo y reflejo.
// Sin WebGL2 (o si algo falla) queda el fondo liso; todo el contenido es HTML.
(() => {
'use strict';
const media = q => matchMedia(q).matches;
if (media('(forced-colors:active)') || media('(prefers-contrast:more)') || media('(prefers-reduced-transparency:reduce)')) return;
const root = document.documentElement, boton = document.querySelector('.pausa'), lienzo = document.createElement('canvas');
const gl = lienzo.getContext('webgl2', {alpha: false, antialias: false, powerPreference: 'low-power'});
if (!gl) return;
const MAX = 20;

const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;precision highp int;
uniform sampler2D uLetras;uniform vec4 uCaja[${MAX}];uniform int uN;
uniform vec2 uTam,uLuz;uniform float uDpr,uT,uOn;
out vec4 o;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float caja(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
// Una capa de lluvia: letra de tamaño s, con desenfoque b (0 = nítida)
vec2 lluvia(vec2 p,float s,float vel,float k,float b){
  vec2 c=vec2(s*.62,s),g=floor(p/c),f=fract(p/c);
  float r=h11(g.x+k*71.),largo=14.+r*26.,ciclo=largo+10.+h11(g.x*3.1+k)*46.;
  float y=mod(g.y-floor(uT*vel*(.5+r))+floor(r*977.),ciclo); // la cabeza cae; detrás queda la estela
  float d=ciclo-1.-y;
  float v=d<largo?pow(1.-d/largo,1.6):0.;
  if(v<=0.)return vec2(0);
  float n=floor(h21(g+floor(uT*(.4+2.*h21(g+k)))*7.+k)*64.);
  vec2 uv=(vec2(mod(n,8.),floor(n/8.))+clamp(f,.02,.98))/8.;
  float t=textureLod(uLetras,uv,b+log2(64./s/uDpr)).r;
  return vec2(t*v,d<1.?t:0.);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uTam.y-gl_FragCoord.y)/uDpr,tam=uTam/uDpr,m=(p-tam*.5)/tam.y;
  float r2=dot(m,m);
  vec2 q=tam*.5+m*(1.+.09*r2)*tam.y; // vidrio abombado
  float tapa=0.;
  for(int i=0;i<uN;i++)tapa=max(tapa,smoothstep(52.,6.,caja(p-uCaja[i].xy,uCaja[i].zw)));
  float luz=exp(-dot(p-uLuz,p-uLuz)/(tam.y*tam.y*.16));
  vec2 a=lluvia(q+vec2(7,0),13.,5.,1.,1.4),b=lluvia(q,19.,7.,2.,.3),c=lluvia(q+vec2(31,0),46.,9.,3.,3.2);
  float fue=1.-tapa*.95;
  vec3 col=vec3(.0003,.0013,.0008)+vec3(.0006,.0035,.0019)*ruido(m*1.6+vec2(uT*.03,-uT*.02));
  col+=vec3(.02,.2,.085)*a.x*.3*fue;
  col+=(vec3(.03,.42,.17)*b.x*(.42+.75*luz)+vec3(.4,.95,.62)*b.y*(.35+.5*luz))*fue;
  col+=vec3(.02,.3,.12)*c.x*.34*fue;
  col+=vec3(.0015,.014,.007)*luz;
  // Barrido lento y rejilla de fósforo
  float ba=fract(p.y/tam.y*.7-uT*.055);col*=1.+.35*smoothstep(.86,1.,ba)*smoothstep(1.,.985,ba);
  col*=.86+.14*cos(p.y*2.0944);
  // Reflejo de una ventana de la habitación, curvado por el vidrio
  vec2 v=m*(1.+.55*r2)-vec2(-.62+(uLuz.x/tam.x-.5)*.3,-.27+(uLuz.y/tam.y-.5)*.12);v.x+=v.y*.22;
  float w=smoothstep(.035,-.035,caja(v,vec2(.24,.15)))*smoothstep(.0,.02,abs(v.x))*smoothstep(.0,.02,abs(v.y));
  col+=vec3(.55,.8,.72)*.013*w*(1.+v.y*2.);
  col*=1.-.62*smoothstep(.3,1.25,r2);
  // Encendido: una línea que se abre
  float ab=smoothstep(0.,1.,uOn);col*=smoothstep(ab*.75+.004,ab*.7,abs(m.y));
  col+=vec3(.3,1.,.6)*exp(-abs(m.y)*160.)*(1.-ab)*step(.001,uOn)*.35;
  col=1.-exp(-col*1.7);
  // Tras el texto la luz tiene techo: contraste de 4,5:1 como mínimo
  float l=max(dot(col,vec3(.2126,.7152,.0722)),1e-5);col*=mix(1.,.014*(1.-exp(-l/.014))/l,tapa);
  o=vec4(pow(max(col,0.),vec3(1./2.2))+(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)/90.,1);
}`;
const compilar = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
const prog = gl.createProgram(), partes = [compilar(gl.VERTEX_SHADER, VS), compilar(gl.FRAGMENT_SHADER, FS)];
partes.forEach(s => gl.attachShader(prog, s)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Fondo sin WebGL:', gl.getShaderInfoLog(partes[1]) || gl.getProgramInfoLog(prog)); return; }
gl.useProgram(prog);
const U = Object.fromEntries(['uCaja', 'uN', 'uTam', 'uLuz', 'uDpr', 'uT', 'uOn'].map(n => [n, gl.getUniformLocation(prog, n)]));

function letras() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 56px "Geist Mono",monospace';
  // Letras estiradas: la celda es más alta que ancha
  [...'01{}[]<>/\\|$#;:=+*&%!?~^ABCDEF0123456789xfnlsudogrepawkviimpssh01'].slice(0, 64).forEach((t, i) => { x.save(); x.translate(i % 8 * 64 + 32, (i >> 3) * 64 + 34); x.scale(1.5, .92); x.fillText(t, 0, 0); x.restore(); });
  return c;
}

let tapas = [], ancho = 0, alto = 0, escala = Math.min(devicePixelRatio || 1, 1.5);
function medir() {
  ancho = lienzo.clientWidth; alto = lienzo.clientHeight;
  tapas = [...document.querySelectorAll('h2,.ventana,.repo,.espera,footer,.atajos')].map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + scrollY + r.height / 2, r.width / 2, r.height / 2]; });
  const w = Math.round(ancho * escala), h = Math.round(alto * escala);
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
}
const quieto = matchMedia('(prefers-reduced-motion:reduce)'), cajas = new Float32Array(MAX * 4);
let pausado = quieto.matches, reloj = 40, previo = 0, encendido = pausado ? 1 : 0, pedido = 0, raton = null, luz = null, suma = 0, cuadros = 0;
function dibujar() {
  let n = 0;
  for (const [x, y, w, h] of tapas) { const v = y - scrollY; if (n < MAX && v + h > -60 && v - h < alto + 60) cajas.set([x, v, w, h], n++ * 4); }
  const t = reloj * .17, meta = raton || [ancho * (.5 + .4 * Math.sin(t)), alto * (.42 + .3 * Math.sin(t * 1.4 + 1))];
  if (!luz) luz = [...meta];
  if (!pausado) for (const i of [0, 1]) luz[i] += (meta[i] - luz[i]) * .07;
  root.style.setProperty('--lx', (luz[0] / ancho).toFixed(3));
  gl.viewport(0, 0, lienzo.width, lienzo.height);
  gl.uniform4fv(U.uCaja, cajas); gl.uniform1i(U.uN, n); gl.uniform2f(U.uTam, lienzo.width, lienzo.height); gl.uniform2f(U.uLuz, ...luz);
  gl.uniform1f(U.uDpr, lienzo.width / ancho); gl.uniform1f(U.uT, reloj); gl.uniform1f(U.uOn, encendido);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function cuadro(ahora) {
  pedido = 0;
  const real = previo ? ahora - previo : 16; previo = ahora;
  if (!pausado) {
    const dt = Math.min(real, 50) / 1000; reloj += dt; encendido = Math.min(1, encendido + dt / .9);
    // Equipos lentos: menos resolución; si aun así no llega, imagen fija
    if (real < 500) { suma += real; cuadros++; }
    if (cuadros === 45) {
      const m = suma / cuadros; suma = cuadros = 0;
      if (m > 24 && escala > .5) { escala = Math.max(.5, escala * .75); medir(); } else if (m > 45) pausar(true);
    }
  }
  dibujar();
  if (!pausado) pedir();
}
const pedir = () => { if (!pedido) pedido = requestAnimationFrame(cuadro); };
function pausar(si) {
  pausado = si; previo = suma = cuadros = 0; if (si) encendido = 1;
  boton.querySelector('span').textContent = si ? 'Reanudar animación' : 'Pausar animación';
  boton.classList.toggle('parada', si); pedir();
  if (si) dispatchEvent(new Event('pausa'));
}
document.fonts.load('600 56px "Geist Mono"').catch(() => {}).then(() => {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, letras()); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  document.querySelector('.fondo').append(lienzo); boton.hidden = false;
  medir(); pausar(pausado);
  new ResizeObserver(() => { medir(); pedir(); }).observe(document.body);
  addEventListener('resize', () => { medir(); pedir(); });
  addEventListener('scroll', pedir, {passive: true});
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') raton = [e.clientX, e.clientY]; }, {passive: true});
  root.addEventListener('pointerleave', () => { raton = null; });
  boton.addEventListener('click', () => pausar(!pausado));
  quieto.addEventListener('change', e => pausar(e.matches));
  document.addEventListener('visibilitychange', () => { previo = suma = cuadros = 0; });
  lienzo.addEventListener('webglcontextlost', () => { pausado = true; lienzo.remove(); boton.hidden = true; });
});
})();
