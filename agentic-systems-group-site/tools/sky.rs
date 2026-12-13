//! Deterministic art for The Advent. Run tools/render.ps1 to export the two skies.
use std::{env, io::Write, thread};

fn hash(x: i32, y: i32) -> f64 {
    let mut n = (x as u32).wrapping_mul(0x78158d13) ^ (y as u32).wrapping_mul(0x4e72f563);
    n = (n ^ (n >> 16)).wrapping_mul(0x7feb352d);
    n = (n ^ (n >> 15)).wrapping_mul(0x846ca68b);
    (n ^ (n >> 16)) as f64 / 4294967296.
}
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn smooth(t: f64) -> f64 {
    let x = t.clamp(0., 1.);
    x * x * (3. - 2. * x)
}
fn noise(x: f64, y: f64) -> f64 {
    let (u, v) = (x.floor() as i32, y.floor() as i32);
    let (s, t) = (smooth(x - u as f64), smooth(y - v as f64));
    mix(
        mix(hash(u, v), hash(u + 1, v), s),
        mix(hash(u, v + 1), hash(u + 1, v + 1), s),
        t,
    )
}
fn cloud(mut x: f64, mut y: f64) -> f64 {
    let (mut sum, mut amp) = (0., 0.84);
    for _ in 0..9 {
        sum += (noise(x, y) - 0.5) * amp;
        (x, y) = (1.71 * x + 1.07 * y + 4.3, -1.07 * x + 1.71 * y + 13.2);
        amp *= 0.61;
    }
    sum
}
fn bell(t: f64) -> f64 {
    (-t * t).exp()
}
fn stars(x: f64, y: f64, s: f64, cut: f64) -> f64 {
    let (u, v) = (x * s, y * s);
    let (i, j) = (u.floor() as i32, v.floor() as i32);
    let h = hash(i + 74, j + 30);
    if h < cut {
        return 0.;
    }
    let dx = (u - i as f64 - 0.12 - 0.76 * hash(i, j)) * s.recip();
    let dy = (v - j as f64 - 0.12 - 0.76 * hash(i - 18, j + 10)) * s.recip();
    let a = (h - cut) / (1. - cut);
    let r = dx.hypot(dy);
    let t = 0.00032 + 0.00052 * a.powi(6);
    let flare = if s < 30. {
        0.36 * bell(dx / 0.00036) * bell(dy / 0.006) + 0.4 * bell(dx / 0.009) * bell(dy / 0.00026)
    } else {
        0.
    };
    (0.09 + 2.9 * a.powi(7))
        * (bell(r / t) + 0.095 * bell(r / t / 3.8) + 0.018 * bell(r / t / 10.) + flare)
}
type Color = [f64; 3];
fn add(c: &mut Color, col: Color, intensity: f64) {
    for i in 0..3 {
        c[i] += col[i] * intensity
    }
}
const BLUE: Color = [0.25, 0.57, 1.12];
const ICE: Color = [0.72, 0.91, 1.12];
const GOLD: Color = [1.34, 0.62, 0.23];
fn sky(u: f64, v: f64, world: bool, grain: f64) -> [u8; 3] {
    let (x, y) = (u * 0.945 - v * 0.327, u * 0.327 + v * 0.945);
    let r = x.hypot(y);
    let w = cloud(3. * x, 7. * y);
    let n = cloud(6. * x + w * 0.7, 11. * y + w * 1.4);
    let dust = cloud(36. * x + n, 80. * y - w);
    let gas = (w * 2.5 + 1.8 * n + 1.3 * dust - 0.37).exp();
    let mut c = [0.013, 0.021, 0.043];
    let band = bell((y + 0.035 * w) / 0.19);
    add(&mut c, BLUE, 0.022 * (gas + 0.5) + 0.053 * band * gas);
    add(
        &mut c,
        [0.81, 0.54, 0.43],
        (0.012 + 0.14 * band) * gas * smooth(1.6 * n + 0.3),
    );
    let field = stars(x, y, 169., 0.60) + stars(x, y, 76., 0.78) + stars(x, y, 18., 0.96);
    add(&mut c, ICE, field * (0.25 + band * 0.53));
    if world {
        let limb = (x + 0.12).hypot(y - 1.37) - 1.24;
        let light = bell((x - 0.22) / 0.49);
        let land = cloud(15. * x, 27. * limb + 1.9 * w);
        if limb < 0. {
            c = [0.008, 0.018, 0.034];
            add(
                &mut c,
                BLUE,
                0.51 * light * (limb * 11.).exp() * (0.85 + land + w * 0.4),
            );
            add(
                &mut c,
                GOLD,
                (land * 6. - 3.).exp() * smooth(3. * dust) * smooth(-limb * 19.),
            );
        }
        add(
            &mut c,
            BLUE,
            (light + 0.2) * (0.15 * bell(limb / 0.12) + 0.6 * bell(limb / 0.018)),
        );
        add(&mut c, ICE, light * 1.85 * bell(limb / 0.0024));
        let moon = (x - 0.19).hypot(y + 0.18) - 0.079;
        if moon < 0. {
            c = [0.012, 0.017, 0.031];
            add(
                &mut c,
                [0.69, 0.63, 0.57],
                smooth(8. * (x + y + 0.04)) * (1.35 + n + dust * 0.4) * bell(moon / 0.021),
            );
        }
        add(
            &mut c,
            ICE,
            0.38 * bell(moon / 0.0013) * smooth(7. * (x + y + 0.05)),
        );
    } else {
        let a = y.atan2(x);
        let edge = r - 0.176;
        let near = smooth((y + 0.07) * 7.);
        let phase = 0.4 + 0.35 * a.cos() + 0.16 * (a * 3.).sin();
        let spice = cloud(8. * x, 8. * y);
        let ridges = cloud(edge * 137. + spice * 0.95, a * 1.4 + 13. * edge);
        let striae = cloud(edge * 540. + spice * 1.9, x * 18. + y * 9.);
        let density = (0.7 * spice + 1.1 * ridges + 0.54 * striae).exp();
        let arc = (0.46 + phase) * (1. - 0.75 * near);
        let arc_light = (0.34 * bell(edge / 0.118) + 0.59 * bell(edge / 0.029)) * density * arc;
        for v in &mut c {
            *v *= smooth((edge + 0.004) / 0.038)
        }
        let inner = smooth((edge + 0.003) / 0.011);
        add(&mut c, BLUE, arc_light * inner);
        add(&mut c, GOLD, arc_light * inner * smooth(phase * 2.3 - 0.74));
        add(
            &mut c,
            ICE,
            (1.3 * bell(edge / 0.0013) + 0.28 * bell(edge / 0.005) + 0.11 * bell(edge / 0.016))
                * (0.4 + phase),
        );
        let z = y - 0.016 - 0.044 * bell(x / 0.26);
        let depth = (0.43 + 0.58 * bell((x - 0.19) / 0.31)) * (0.5 + 0.5 * bell(x / 0.47));
        let h = 0.008 + 0.032 * x.abs();
        let s = z / h + spice * 0.34;
        let fil = cloud(6. * x, 5. * s + 0.64 * w);
        let texture = (fil * 1.15 + n * 0.41 + dust * 0.82).exp();
        let halo = bell(s / 3.6) * texture * depth;
        let lane = (1.25 * bell(s / 0.68) + 0.48 * bell(s / 1.8)) * texture * depth;
        add(&mut c, GOLD, halo * 0.28 + lane * 0.95);
        add(&mut c, ICE, lane * 0.75 + 0.53 * bell(s / 0.19) * depth);
        add(
            &mut c,
            [1.1, 0.47, 0.19],
            0.26 * bell(z / 0.09) * bell((x - 0.16) / 0.38),
        );
        let sun = (x - 0.176).hypot(z);
        add(
            &mut c,
            [1., 0.76, 0.45],
            0.09 / (sun * 28. + 0.016) + 0.85 * bell(sun / 0.045),
        );
    }
    c.map(|color| {
        ((1. - (-color.max(0.)).exp() + grain * 0.037) * 255.)
            .round()
            .clamp(0., 255.) as u8
    })
}
fn main() {
    let world = env::args().nth(1).unwrap() == "orbit";
    let (width, height) = (3200, 1800);
    let mut data = vec![0; 3 * width * height];
    thread::scope(|scope| {
        for (block, chunk) in data.chunks_mut(3 * width * 100).enumerate() {
            scope.spawn(move || {
                for (j, pixel) in chunk.chunks_exact_mut(3).enumerate() {
                    let (i, k) = (j % width, j / width + block * 100);
                    let (x, y) = (
                        (i as f64 - width as f64 * 0.708) / height as f64,
                        k as f64 / height as f64 - 0.49,
                    );
                    pixel.copy_from_slice(&sky(x, y, world, hash(i as i32, k as i32) - 0.5));
                }
            });
        }
    });
    let mut file = std::fs::File::create(env::args().nth(2).unwrap()).unwrap();
    file.write_all(&data).unwrap();
}
