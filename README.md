<div align="center">

<img src="docs/title.png" alt="NEON PAWS title screen" width="100%"/>

# 🐾 NEON PAWS: Cyber-Cat Survivors

**You're a cyber-cat. They're an endless swarm of glitch bugs. Survive 10 minutes.**

### [▶ PLAY FREE IN YOUR BROWSER](https://faaiz-ali-ahmad.github.io/neon-paws/)

Desktop · Mobile · Gamepad. No install, no sign-up.

<img src="docs/gameplay.gif" alt="NEON PAWS gameplay" width="100%"/>

</div>

## 🎮 The game
A fast "survivors"-style arcade game with a neon pixel-art look. Your weapons fire automatically; your job is to **move, dodge and choose the right upgrades**. Every level-up offers 3 cards, so every run builds differently.

- **7 weapons** that each level up to 5: Laser Purr, Yarn Orbit, Firewall aura, Packet Storm, Chain Zap, Claw Swipe and Byte Mines.
- **7 passives** such as Overclock, Crit Chip, Nine Lives and Magnet Collar. You get up to 6 weapon and 6 passive slots.
- **6 enemy types** with their own behavior: chasers, dashers that telegraph their charge, ranged spitters, splitters and armored tanks.
- **Elite enemies** drop treasure chests full of free upgrades.
- **3 bosses**: SEGFAULT, KERNEL PANIC and BLUE SCREEN, each with bullet rings, charge attacks and summons.
- **Swarm events**, plus healing fish 🐟, magnets 🧲 and screen-clearing bombs 💣.
- **Endless mode** after you win.
- **6 zones that change every 5 levels:** Neon Grid, Cyber Forest (healing mushrooms), Lava Core (erupting geysers), Frozen Server (slippery ice), Vapor Beach (gold coins) and The Void (meteor strikes). Each has its own floor, scenery and ambient effects, and once reached it unlocks as a harder starting zone that pays more gold.
- **🐱 Cat Closet:** dress up your cat with 8 fur colors, 8 hats, face items, 6 outfits (capes, hoodies, armor, a space helmet), 5 movement trails and pet companions. Some items are unlocked by beating bosses, reaching zones or winning a run.
- **Permanent upgrade shop:** spend the gold from each run on lasting stat boosts and a one-time revive.
- **End-of-run stats** with a damage breakdown for every weapon.
- **Synthwave soundtrack and sound effects**, generated live with the Web Audio API.

## 🕹️ Controls
| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Move | WASD / arrow keys | Drag anywhere | Left stick / D-pad |
| Pick upgrade | 1 · 2 · 3 or click | Tap | A |
| Pause | Esc / P | — | Start |
| Mute music | M | Settings | — |

## 🛠️ How it's built
- **No engine and no libraries:** plain JavaScript ES modules and HTML5 Canvas.
- **No image or audio files.** Every sprite is a pixel map rendered into a cached canvas at load time (with the glow baked in), and every sound and the music are synthesized in code.
- **Performance:** a spatial-hash grid handles collisions and enemy separation, so 300+ enemies and hundreds of projectiles hold 60 FPS. Off-screen culling and gem merging keep it fast on phones.
- **Responsive and high-DPI**, with touch joystick and Gamepad API support, and progress saved in `localStorage`.

```
src/
├── main.js     # boot, game loop, HUD, save data
├── game.js     # world simulation: player, enemies, bosses, weapons, pickups, rendering
├── data.js     # balance tables (weapons, passives, enemies, spawn director, shop)
├── zones.js    # six themed maps: floors, props, ambient particles, hazards
├── cosmetics.js# Cat Closet: furs, hats, outfits, trails, pets + sprite compositing
├── sprites.js  # pixel-art sprite maps + prerendering
├── audio.js    # synthesized SFX + sequenced synthwave music
├── input.js    # keyboard, touch joystick, gamepad
└── ui.js       # menus, level-up cards, shop, results screen
```

## 🚀 Run locally
```bash
git clone https://github.com/Faaiz-Ali-Ahmad/neon-paws
cd neon-paws
python -m http.server 8000   # ES modules need a local server
# open http://localhost:8000
```


🚀 Liked this? Try my other game, **[Space Fighter](https://faaiz-ali-ahmad.github.io/Space-Fighter-Game/)**: a neon arcade shooter.

---

<div align="center">

Made by **[Faaiz Ali Ahmad](https://github.com/Faaiz-Ali-Ahmad)** · [Portfolio](https://faaiz-ali-ahmad-portfolio.vercel.app) · [Pixel room](https://faaiz-ali-ahmad.github.io/) · [LinkedIn](https://www.linkedin.com/in/faaiz-ali-ahmad/) · [Let's collaborate](https://faaiz-ali-ahmad.github.io/Faaiz-Ali-Ahmad/)

</div>
