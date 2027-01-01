import {
  Color,
  CustomBlending,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector2,
  Vector3,
  type Material,
} from 'three'

/** Jenis gambar untuk satu tanda: bidang biasa, permukaan kaca, dan garis tepi yang bisa dilewati cahaya. */
export const KIND = { plain: 0, glass: 1, rim: 2 } as const

/** Semua tanda di atas karya digambar sekali jalan: kotak bersudut bulat yang ukurannya diatur tiap frame. */
export function createInkMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Alpha kanvasnya ikut benar, karena kanvas ini tembus pandang di atas halaman.
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
    uniforms: {
      uLit: { value: new Color() },
      uDeep: { value: new Color() },
      /** Letak pantulan yang menyapu kaca, dan kuatnya. */
      uSweep: { value: -2 },
      uSheen: { value: 0 },
      /** Cahaya yang berlari di tepi: kuatnya, dan letaknya 0 sampai 1. */
      uRun: { value: 0 },
      uRunAt: { value: 0 },
      uDim: { value: 0 },
      /** Titik di bawah pointer di permukaan kaca, dan kuat cahayanya. */
      uSpot: { value: new Vector3() },
      /** Setengah lebar dan tinggi lempengnya: isi yang masih berpindah tidak keluar dari tepinya. */
      uPlate: { value: new Vector2(1, 1) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 box;
      attribute vec4 tint;
      attribute vec3 trait;
      attribute vec3 seat;
      varying vec2 vLocal;
      varying vec2 vSeat;
      varying vec4 vBox;
      varying vec4 vTint;
      varying vec3 vTrait;
      void main() {
        // Sedikit lebih besar dari bentuknya, supaya tepinya bisa dihaluskan.
        vLocal = position.xy * (box.xy + 0.02);
        vBox = box;
        vTint = tint;
        vTrait = trait;
        float c = cos(seat.z);
        float s = sin(seat.z);
        vSeat = seat.xy + vec2(c * vLocal.x - s * vLocal.y, s * vLocal.x + c * vLocal.y);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(vLocal, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLit;
      uniform vec3 uDeep;
      uniform float uSweep;
      uniform float uSheen;
      uniform float uRun;
      uniform float uRunAt;
      uniform float uDim;
      uniform vec3 uSpot;
      uniform vec2 uPlate;
      varying vec2 vLocal;
      varying vec2 vSeat;
      varying vec4 vBox;
      varying vec4 vTint;
      varying vec3 vTrait;

      float edge(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      void main() {
        vec2 halfSize = vBox.xy * 0.5;
        float d = edge(vLocal, halfSize, min(vBox.z, min(halfSize.x, halfSize.y)));
        float soft = max(fwidth(d), 0.0001);
        float line = vBox.w;
        float body = 1.0 - smoothstep(-soft * 0.5, soft * 0.5, d);
        // Garis tidak pernah lebih tipis dari satu piksel.
        float thick = max(line, soft);
        float ring = 1.0 - smoothstep(thick * 0.5 - soft * 0.5, thick * 0.5 + soft * 0.5, abs(d + thick * 0.5));
        float shape = mix(body, ring, step(0.0001, line));

        vec3 color = vTint.rgb;
        float alpha = vTint.a;
        float fill = vTrait.x;
        float kind = vTrait.z;

        // Baris formulir menyala dari kiri ke kanan.
        float filled = fill <= 0.001 ? 0.0 : 1.0 - smoothstep(fill - 0.02, fill + 0.02, vLocal.x / vBox.x + 0.5);
        color = mix(color, uLit, filled);
        alpha = mix(alpha, 1.0, filled);
        // Bidang yang menunggu seluruh isian terisi setelah garisnya.
        shape = mix(shape, body, filled);

        float spot = exp(-dot(vSeat - uSpot.xy, vSeat - uSpot.xy) * 9.0) * uSpot.z;
        float sweep = exp(-pow((vSeat.x + vSeat.y * 0.45 - uSweep) * 5.5, 2.0));

        if (kind > 0.5 && kind < 1.5) {
          vec2 uv = vLocal / vBox.xy + 0.5;
          float slope = clamp((1.0 - uv.y) * 0.8 + uv.x * 0.2, 0.0, 1.0);
          color = mix(color, uDeep, slope * 0.62);
          // Satu pantulan miring yang bergeser saat karyanya menoleh.
          float band = uv.x * 0.9 + uv.y * 0.35 - 0.78 - uSheen;
          color += (smoothstep(-0.2, 0.0, band) * (1.0 - smoothstep(0.0, 0.012, band)) * 0.055 + smoothstep(0.0, 0.3, 0.3 - abs(band)) * 0.02);
          color += uLit * (spot * 0.2 + sweep * 0.28);
        } else if (kind > 1.5) {
          float around = atan(vLocal.y / vBox.y, vLocal.x / vBox.x) / 6.2831853;
          float behind = fract(around - uRunAt);
          float run = pow(behind, 4.5) * uRun;
          color = mix(color, uLit, clamp(run * 1.3 + spot * 0.7 + sweep * 0.6, 0.0, 1.0));
          color *= 1.0 + run * 0.8;
          alpha = max(alpha, run);
        } else {
          color += color * (spot * 0.45 + sweep * 0.5);
          // Garis bantu yang bersudut tajam memang melewati tepi.
          vec2 over = abs(vSeat) - uPlate + 0.015;
          if (vBox.z > 0.001) alpha *= 1.0 - smoothstep(0.0, 0.01, max(over.x, over.y));
        }

        color *= 1.0 + vTrait.y * 0.35;
        color *= 1.0 - uDim * 0.62;
        gl_FragColor = vec4(color, alpha * shape);
        if (gl_FragColor.a < 0.003) discard;
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Lempengnya melebar dan memendek tanpa mengubah sudutnya: hanya titik di tiap sisi yang digeser. */
function stretch<M extends Material>(material: M) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 grow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xy += sign(position.xy) * grow;')
  }
  return material
}

export function createSlabMaterials() {
  return {
    surface: stretch(new MeshStandardMaterial({ roughness: 0.4, metalness: 0.4 })),
    depth: stretch(new MeshDepthMaterial()),
  }
}
