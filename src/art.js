// Soldier art ported from his own module files.
//
// The drawing is his: the body, clothes, hair, faces and boots come from his
// avatar_wardrobe.js renderCustomSoldier, and the face shading, nose, blinking
// and muzzle light come from his hd_doodle_art_and_maps_overhaul.js overlay.
// The only things changed here are the plumbing: his code patched window globals
// and read a global avatarConfig, so it is wrapped as a plain function that takes
// the engine's soldier state instead. His ten named characters are his
// CLASSIC_10_CHARACTERS presets, untouched.

export const DEFAULT_CFG = {
  skinColor: '#f5cd79', hairStyle: 1, hairColor: '#2c3e50', eyeStyle: 0,
  eyebrowStyle: 0, sideburns: false, maskStyle: 0, shirtStyle: 1,
  shirtColor: '#2980b9', undershirtColor: '#dfe6e9', pantsColor: '#2c3e50',
  bootsColor: '#1e272e', glovesColor: '#1e272e', bodyScale: 1, headScale: 1,
};

const CLASSIC_10_CHARACTERS = [
    { name: "1. Sarge (الرقيب)", cfg: { skinColor: "#f5cd79", hairStyle: 1, hairColor: "#4b3818", eyebrowColor: "#4b3818", sideburns: true, eyebrowStyle: 1, eyeStyle: 0, mouthStyle: 1, shirtStyle: 1, shirtColor: "#27ae60", undershirtColor: "#ecf0f1", pantsColor: "#2c3e50", glovesColor: "#1e272e", bootsColor: "#111", hatStyle: 1, hatColor: "#27ae60", beardStyle: 1, scarfEnabled: true, scarfColor: "#f1c40f", headScale: 1.05, bodyScale: 1.1, cosmeticVest: true } },
    { name: "2. Viper (القناص)", cfg: { skinColor: "#f3a683", hairStyle: 2, hairColor: "#1e272e", eyebrowColor: "#1e272e", sideburns: false, eyebrowStyle: 1, eyeStyle: 1, mouthStyle: 0, shirtStyle: 3, shirtColor: "#2f3640", undershirtColor: "#7f8fa6", pantsColor: "#1e272e", glovesColor: "#000", bootsColor: "#111", hatStyle: 0, hatColor: "#000", beardStyle: 0, scarfEnabled: true, scarfColor: "#e74c3c", headScale: 1.0, bodyScale: 0.95, cosmeticVest: true } },
    { name: "3. Ghost (الشبح)", cfg: { skinColor: "#dfe6e9", hairStyle: 0, hairColor: "#fff", eyebrowColor: "#636e72", sideburns: false, eyebrowStyle: 1, eyeStyle: 2, mouthStyle: 2, shirtStyle: 3, shirtColor: "#1e272e", undershirtColor: "#2d3436", pantsColor: "#1e272e", glovesColor: "#2d3436", bootsColor: "#000", hatStyle: 3, hatColor: "#ecf0f1", beardStyle: 0, scarfEnabled: false, scarfColor: "#fff", headScale: 1.0, bodyScale: 1.0, cosmeticVest: true } },
    { name: "4. Cobra (النينجا)", cfg: { skinColor: "#f5cd79", hairStyle: 3, hairColor: "#c0392b", eyebrowColor: "#c0392b", sideburns: false, eyebrowStyle: 1, eyeStyle: 1, mouthStyle: 2, shirtStyle: 3, shirtColor: "#111", undershirtColor: "#c0392b", pantsColor: "#111", glovesColor: "#c0392b", bootsColor: "#111", hatStyle: 0, hatColor: "#c0392b", beardStyle: 0, scarfEnabled: true, scarfColor: "#c0392b", headScale: 0.95, bodyScale: 0.95, cosmeticVest: false } },
    { name: "5. Tank (المدرع)", cfg: { skinColor: "#d19c66", hairStyle: 1, hairColor: "#2c3e50", eyebrowColor: "#2c3e50", sideburns: true, eyebrowStyle: 1, eyeStyle: 0, mouthStyle: 1, shirtStyle: 2, shirtColor: "#576574", undershirtColor: "#222f3e", pantsColor: "#222f3e", glovesColor: "#111", bootsColor: "#111", hatStyle: 4, hatColor: "#576574", beardStyle: 3, scarfEnabled: false, scarfColor: "#576574", headScale: 1.15, bodyScale: 1.25, cosmeticVest: true } },
    { name: "6. Cowboy (راعي البقر)", cfg: { skinColor: "#f5cd79", hairStyle: 1, hairColor: "#b3743b", eyebrowColor: "#b3743b", sideburns: true, eyebrowStyle: 0, eyeStyle: 0, mouthStyle: 0, shirtStyle: 1, shirtColor: "#cc8e35", undershirtColor: "#fff", pantsColor: "#227093", glovesColor: "#4b3818", bootsColor: "#4b3818", hatStyle: 2, hatColor: "#834c32", beardStyle: 1, scarfEnabled: true, scarfColor: "#ff4757", headScale: 1.05, bodyScale: 1.0, cosmeticVest: false } },
    { name: "7. Cyborg (الآلي)", cfg: { skinColor: "#b2bec3", hairStyle: 2, hairColor: "#00d2d3", eyebrowColor: "#00d2d3", sideburns: false, eyebrowStyle: 1, eyeStyle: 3, mouthStyle: 1, shirtStyle: 2, shirtColor: "#2c3e50", undershirtColor: "#00d2d3", pantsColor: "#2c3e50", glovesColor: "#00d2d3", bootsColor: "#111", hatStyle: 0, hatColor: "#00d2d3", beardStyle: 0, scarfEnabled: false, scarfColor: "#00d2d3", headScale: 1.0, bodyScale: 1.1, cosmeticVest: true } },
    { name: "8. Hazmat (الكيميائي)", cfg: { skinColor: "#f5cd79", hairStyle: 0, hairColor: "#f1c40f", eyebrowColor: "#111", sideburns: false, eyebrowStyle: 0, eyeStyle: 1, mouthStyle: 0, shirtStyle: 1, shirtColor: "#f1c40f", undershirtColor: "#111", pantsColor: "#f39c12", glovesColor: "#111", bootsColor: "#111", hatStyle: 4, hatColor: "#f1c40f", beardStyle: 0, scarfEnabled: false, scarfColor: "#f1c40f", headScale: 1.1, bodyScale: 1.05, cosmeticVest: false } },
    { name: "9. Desert (الصحراوي)", cfg: { skinColor: "#c68642", hairStyle: 1, hairColor: "#111", eyebrowColor: "#111", sideburns: true, eyebrowStyle: 1, eyeStyle: 2, mouthStyle: 0, shirtStyle: 1, shirtColor: "#d1ccc0", undershirtColor: "#84817a", pantsColor: "#ccae62", glovesColor: "#4b3818", bootsColor: "#4b3818", hatStyle: 1, hatColor: "#ccae62", beardStyle: 2, scarfEnabled: true, scarfColor: "#ccae62", headScale: 1.0, bodyScale: 1.05, cosmeticVest: true } },
    { name: "10. Rookie (المجند)", cfg: { skinColor: "#f5cd79", hairStyle: 2, hairColor: "#e67e22", eyebrowColor: "#e67e22", sideburns: false, eyebrowStyle: 0, eyeStyle: 0, mouthStyle: 0, shirtStyle: 0, shirtColor: "#2ecc71", undershirtColor: "#ffffff", pantsColor: "#3498db", glovesColor: "#7f8c8d", bootsColor: "#2c3e50", hatStyle: 0, hatColor: "#fff", beardStyle: 0, scarfEnabled: true, scarfColor: "#2ecc71", headScale: 1.0, bodyScale: 0.9, cosmeticVest: false } }
];

// The engine's name for his preset list.
export const CHARACTERS = CLASSIC_10_CHARACTERS;


function drawSoldierBase(targetCtx, cx, cy, scale, angle, vx, vy, isFlying, isFiring, weaponName, customCfg, isBot) {
    const cfg = customCfg || DEFAULT_CFG;
    const facingLeft = Math.cos(angle) < 0;

    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.scale(scale, scale);

    // Walk cycle. His sheets hold one pose per character, so the motion has to
    // come from the rig: each leg swings from the hip with a knee, the boot
    // follows the ankle, and the body bobs on the footfall. The phase advances
    // with speed, so the feet keep pace with the ground instead of skating, and
    // it stops when he stops.
    const spd = Math.abs(vx);
    const onFoot = !isFlying && Math.abs(vy) < 90;
    const amp = onFoot ? Math.min(0.85, 0.18 + spd / 700) : 0;
    const cadence = Math.min(3.1, 0.9 + spd / 200);
    const phase = (Date.now() / 1000) * cadence * Math.PI * 2;
    const swing = Math.sin(phase) * amp;
    const bob = onFoot ? Math.abs(Math.sin(phase)) * 2.6 * (amp / 0.85) : 0;

    // At phone size a 9 px leg on his dark floor disappears, so the legs are
    // lifted a shade off his trouser colour and the boots get a lighter top
    // edge. Without that the stride is invisible below about 12% of the screen.
    const lift = (hex, amt) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
      if (!m) return '#8d99ae';
      const n = parseInt(m[1], 16);
      const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * amt));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    };
    const legColor = isBot ? "#7f8fa6" : lift(cfg.pantsColor, 0.34);
    const bootColor = isBot ? "#111" : cfg.bootsColor;
    targetCtx.strokeStyle = legColor;
    targetCtx.lineWidth = 5.5;
    targetCtx.lineCap = "round";
    targetCtx.fillStyle = bootColor;

    const drawLeg = (hipX, a, flex) => {
      const kx = hipX + Math.sin(a) * 6.4 - flex * 2.4;
      const ky = 10 + Math.cos(a) * 6.4;
      const sa = a - flex * 0.55;
      const ax = kx + Math.sin(sa) * 5.4;
      const ay = ky + Math.cos(sa) * 5.4;
      targetCtx.beginPath();
      targetCtx.moveTo(hipX, 10);
      targetCtx.lineTo(kx, ky);
      targetCtx.lineTo(ax, ay);
      targetCtx.stroke();
      targetCtx.fillRect(ax - 4.5, ay - 2.6, 9, 5.6);
      // lighter top edge on the boot so the foot reads against the floor
      targetCtx.fillStyle = isBot ? "#57606f" : lift(bootColor, 0.45);
      targetCtx.fillRect(ax - 4.5, ay - 2.6, 9, 1.4);
      targetCtx.fillStyle = bootColor;
    };

    if (isFlying) {
      // Tucked back under him while the jetpack holds him up.
      drawLeg(-3.5, 0.6, 0.55);
      drawLeg(3.5, 0.28, 0.75);
    } else {
      drawLeg(-3.5, swing, Math.max(0, -Math.sin(phase)) * 0.8);
      drawLeg(3.5, -swing, Math.max(0, Math.sin(phase)) * 0.8);
    }

    // His ruling: no pack on the back. The flame comes from under the leg, and
    // that is what lifts him, so nothing is drawn on his back at all.
    if (isFlying) {
        const legX = facingLeft ? 5 : -9; // under the trailing leg
        const flameLen = 12 + Math.random() * 9;
        const grad = targetCtx.createLinearGradient(legX, 18, legX, 18 + flameLen);
        grad.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
        grad.addColorStop(0.4, 'rgba(255, 214, 120, 0.75)');
        grad.addColorStop(1, 'rgba(190, 205, 235, 0)');
        targetCtx.fillStyle = grad;
        targetCtx.beginPath();
        targetCtx.moveTo(legX, 18);
        targetCtx.lineTo(legX + 3, 18 + flameLen);
        targetCtx.lineTo(legX + 6, 18);
        targetCtx.closePath();
        targetCtx.fill();
    }

    // Everything above the hips rides the bob, and a firing soldier kicks back
    // against his own aim.
    const recoil = isFiring ? (facingLeft ? 1.8 : -1.8) : 0;
    targetCtx.save();
    targetCtx.translate(recoil, -bob);

    targetCtx.fillStyle = isBot ? "#ecf0f1" : cfg.undershirtColor;
    targetCtx.strokeStyle = "#1e272e";
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.roundRect(-10, -8, 20, 20, 5);
    targetCtx.fill();
    targetCtx.stroke();

    if (isBot || cfg.shirtStyle > 0) {
        targetCtx.fillStyle = isBot ? "#c0392b" : (cfg.shirtStyle === 3 ? "#1e272e" : cfg.shirtColor);
        targetCtx.beginPath();
        targetCtx.roundRect(-10, -8, 20, 20, 5);
targetCtx.fill();
targetCtx.stroke();
if (!isBot && cfg.shirtStyle === 2) {
targetCtx.strokeStyle = "#bdc3c7";
targetCtx.lineWidth = 2.5;
targetCtx.strokeRect(-8, -5, 16, 14);
}
}
targetCtx.fillStyle = isBot ? "#f5cd79" : cfg.skinColor;
targetCtx.strokeStyle = "#1e272e";
targetCtx.lineWidth = 2;
targetCtx.beginPath();
targetCtx.arc(0, -17, 11.5, 0, Math.PI * 2);
targetCtx.fill();
targetCtx.stroke();
// السوالف (Sideburns)
if (!isBot && cfg.sideburns) {
targetCtx.fillStyle = cfg.hairColor;
const sbX = facingLeft ? 5 : -8;
targetCtx.fillRect(sbX, -18, 3.5, 8);
}
// الشعر والخوذة (Hair Styles)
targetCtx.fillStyle = isBot ? "#2c3e50" : cfg.hairColor;
const hStyle = isBot ? 4 : cfg.hairStyle;
if (hStyle === 1) { // قصة عسكرية
targetCtx.beginPath();
targetCtx.arc(0, -19, 11.5, Math.PI, 0);
targetCtx.fill();
} else if (hStyle === 2) { // شعر شائك (Spiky)
targetCtx.beginPath();
targetCtx.moveTo(-10, -22); targetCtx.lineTo(-6, -32); targetCtx.lineTo(-2, -25);
targetCtx.lineTo(2, -34); targetCtx.lineTo(6, -25); targetCtx.lineTo(10, -31);
targetCtx.lineTo(11, -21);
targetCtx.fill();
} else if (hStyle === 3) { // موهوك (Mohawk)
targetCtx.fillRect(-3, -33, 6, 10);
} else if (hStyle === 4) { // خوذة عسكرية
targetCtx.beginPath();
targetCtx.arc(0, -19, 12.5, Math.PI, 0);
targetCtx.fill();
targetCtx.stroke();
}
const dir = facingLeft ? -4 : 4;
const eyeType = isBot ? 1 : cfg.eyeStyle;
if (eyeType === 0) { // عيون طبيعية
targetCtx.fillStyle = "#fff";
targetCtx.beginPath();
targetCtx.arc(dir - 3, -16, 3, 0, Math.PI * 2);
targetCtx.arc(dir + 3, -16, 3, 0, Math.PI * 2);
targetCtx.fill();
targetCtx.fillStyle = "#000";
targetCtx.beginPath();
targetCtx.arc(dir - 3 + (facingLeft ? -1 : 1), -16, 1.3, 0, Math.PI * 2);
targetCtx.arc(dir + 3 + (facingLeft ? -1 : 1), -16, 1.3, 0, Math.PI * 2);
targetCtx.fill();
} else if (eyeType === 1) { // نظارة قتال (Goggles)
targetCtx.fillStyle = "#ecf0f1";
targetCtx.strokeStyle = "#111";
targetCtx.lineWidth = 1.5;
targetCtx.beginPath();
targetCtx.arc(dir - 3, -16, 3.8, 0, Math.PI * 2);
targetCtx.arc(dir + 3, -16, 3.8, 0, Math.PI * 2);
targetCtx.fill();
targetCtx.stroke();
} else if (eyeType === 2) { // نظارة شمسية سوداء
targetCtx.fillStyle = "#111";
targetCtx.fillRect(dir - 7, -19, 14, 5);
} else if (eyeType === 3) { // عين سايبورغ حمراء
targetCtx.fillStyle = "#ff4757";
targetCtx.beginPath();
targetCtx.arc(dir + 2, -16, 3.5, 0, Math.PI * 2);
targetCtx.fill();
}
// الحواجب (Eyebrows)
targetCtx.strokeStyle = isBot ? "#111" : cfg.hairColor;
targetCtx.lineWidth = 2;
targetCtx.beginPath();
if (!isBot && cfg.eyebrowStyle === 1) { // حواجب غاضبة
targetCtx.moveTo(dir - 6, -22); targetCtx.lineTo(dir - 1, -20);
targetCtx.moveTo(dir + 6, -22); targetCtx.lineTo(dir + 1, -20);
} else { // حواجب عادية
targetCtx.moveTo(dir - 6, -21); targetCtx.lineTo(dir - 1, -21);
targetCtx.moveTo(dir + 1, -21); targetCtx.lineTo(dir + 6, -21);
}
targetCtx.stroke();
const mStyle = isBot ? 1 : cfg.mouthStyle;
targetCtx.strokeStyle = "#111";
targetCtx.lineWidth = 1.8;
targetCtx.beginPath();
if (mStyle === 0) { // ابتسامة عريضة
targetCtx.arc(dir, -11, 4, 0.1 * Math.PI, 0.9 * Math.PI);
targetCtx.stroke();
} else if (mStyle === 1) { // تكشيرة مقاتل
targetCtx.moveTo(dir - 4, -9); targetCtx.lineTo(dir + 4, -10);
targetCtx.stroke();
} else if (mStyle === 2) { // قناع نينجا سفلي
targetCtx.fillStyle = "#1e272e";
targetCtx.fillRect(-9, -13, 18, 7);
}
targetCtx.save();
targetCtx.rotate(angle);
if (facingLeft) targetCtx.scale(1, -1);
if (typeof drawDetailedWeapon === 'function') {
const prevCtx = ctx;
window.ctx = targetCtx;
drawDetailedWeapon(weaponName || "M4A1");
window.ctx = prevCtx;
}
targetCtx.fillStyle = isBot ? "#2c3e50" : cfg.glovesColor;
targetCtx.strokeStyle = "#111";
targetCtx.lineWidth = 1.5;
targetCtx.beginPath();
targetCtx.arc(6, 3, 3.8, 0, Math.PI * 2);
targetCtx.arc(16, 3, 3.8, 0, Math.PI * 2);
targetCtx.fill();
targetCtx.stroke();
targetCtx.restore();
targetCtx.restore();
targetCtx.restore();
}

function drawSoldierHD(targetCtx, cx, cy, scale, angle, vx, vy, isFlying, isFiring, weaponName, customCfg, isBot) {
    const cfg = customCfg || DEFAULT_CFG;
    const bodyMod = isBot ? 1.0 : (cfg.bodyScale || 1.0);
    const headMod = isBot ? 1.0 : (cfg.headScale || 1.0);
    const facingLeft = Math.cos(angle) < 0;
    const dir = facingLeft ? -4 : 4;

    if (typeof platforms !== 'undefined' && targetCtx === ctx) {
        let closestGroundY = 9999;
        platforms.forEach(p => {
            if (cx > p.x && cx < p.x + p.w && p.y >= cy + 15 && p.y < closestGroundY) {
                closestGroundY = p.y;
            }
        });
        const distToGround = closestGroundY - (cy + 22);
        if (distToGround >= 0 && distToGround < 140) {
            const shadowScale = 1 - (distToGround / 140);
            targetCtx.fillStyle = `rgba(0, 0, 0, ${0.45 * shadowScale})`;
            targetCtx.beginPath();
            targetCtx.ellipse(cx, closestGroundY, 16 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
            targetCtx.fill();
        }
    }

    drawSoldierBase(targetCtx, cx, cy, scale, angle, vx, vy, isFlying, isFiring, weaponName, customCfg, isBot);

    targetCtx.save();
    targetCtx.translate(cx, cy);
    targetCtx.scale(scale * bodyMod, scale * bodyMod);

    targetCtx.fillStyle = "rgba(0, 0, 0, 0.16)";
    targetCtx.beginPath();
    targetCtx.arc(facingLeft ? 3 : -3, -16 * headMod, 10 * headMod, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.strokeStyle = "#1e272e";
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.arc(dir + (facingLeft ? -2 : 2), -14 * headMod, 2, Math.PI * 0.5, Math.PI * 1.5, !facingLeft);
    targetCtx.stroke();

    // رمش العين الطبيعي كل 3.5 ثوانٍ (Eye Blinking Animation)
    const isBlinking = (Math.floor(Date.now() / 150) % 24 === 0);
    if (isBlinking && (isBot || cfg.eyeStyle === 0)) {
        targetCtx.fillStyle = isBot ? "#f5cd79" : (cfg.skinColor || "#f5cd79");
        targetCtx.fillRect(dir - 7, -19 * headMod, 14, 6);
        targetCtx.strokeStyle = "#111";
        targetCtx.beginPath();
        targetCtx.moveTo(dir - 6, -16 * headMod); targetCtx.lineTo(dir - 1, -16 * headMod);
        targetCtx.moveTo(dir + 1, -16 * headMod); targetCtx.lineTo(dir + 6, -16 * headMod);
        targetCtx.stroke();
    }

    if (isFiring || (typeof player !== 'undefined' && player.isFiring && !isBot)) {
        targetCtx.fillStyle = "rgba(255, 242, 0, 0.22)";
        targetCtx.beginPath();
        targetCtx.arc(dir * 2, -14, 18, 0, Math.PI * 2);
        targetCtx.fill();
    }

    targetCtx.restore();
}
// One call the engine uses: his base drawing, then his HD face overlay on top.
export function drawSoldier(ctx, o) {
  const cfg = o.cfg || DEFAULT_CFG;
  const args = [ctx, o.x, o.y, o.scale || 1, o.angle || 0, o.vx || 0, o.vy || 0,
    !!o.flying, !!o.firing, o.weapon || 'M4A1', cfg, !!o.isBot];
  // drawSoldierHD draws the base itself and then the face overlay, so calling
  // the base here as well drew every soldier twice, which doubled the outline
  // weight.
  drawSoldierHD(...args);
}
