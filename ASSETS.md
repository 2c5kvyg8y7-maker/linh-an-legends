# Asset Manifest — LINH AN: LEGENDS OF DAI VIET

All external assets are **CC0-1.0 (Public Domain)** and bundled locally into `public/assets/` for fast, CORS-safe loading (including offline/mobile web). Every asset also has a high-detail procedural Three.js fallback inside `src/core/assetLoader.ts` so the game never crashes or renders blank screens.

## 3D Models (GLB) — Quaternius (CC0-1.0)
Mirror repository: `https://github.com/trebeljahr/quaternius-showcase` (licenses verified in `LICENSES.md`).

| Local Path | Pack | License | Upstream Source URL | Usage | Fallback |
| --- | --- | --- | --- | --- | --- |
| `/assets/models/bamboo_1.glb` | Ultimate Crops Pack | CC0-1.0 | https://quaternius.com/packs/ultimatecrops.html | Lower Village bamboo grove | Segmented jade cylinder culms + leaf tufts |
| `/assets/models/bamboo_2.glb` | Ultimate Crops Pack | CC0-1.0 | https://quaternius.com/packs/ultimatecrops.html | Bamboo grove variation | Segmented jade cylinder culms + leaf tufts |
| `/assets/models/bamboo_4.glb` | Ultimate Crops Pack | CC0-1.0 | https://quaternius.com/packs/ultimatecrops.html | Tall hero bamboo cluster | Segmented jade cylinder culms + leaf tufts |
| `/assets/models/rice_crop.glb` | Ultimate Crops Pack | CC0-1.0 | https://quaternius.com/packs/ultimatecrops.html | Terraced village foliage | Stylized emerald tuft cones |
| `/assets/models/knight_character.glb` | Animated Knight Pack | CC0-1.0 | https://quaternius.com/packs/knightcharacter.html | Iron Invader armored base mesh | Articulated lacquer-iron stylized warrior |
| `/assets/models/helmet_1.glb` | Animated Knight Pack | CC0-1.0 | https://quaternius.com/packs/knightcharacter.html | Armored enemy helm accent | Stylized bronze conical helm |
| `/assets/models/club.glb` | Animated Knight Pack | CC0-1.0 | https://quaternius.com/packs/knightcharacter.html | Stone Ogre / brute weapon | Jagged stone mace |
| `/assets/models/katana.glb` | Animated Knight Pack | CC0-1.0 | https://quaternius.com/packs/knightcharacter.html | Tran Hung Dao Bach Dang Blade | Curved glowing jade-steel saber |
| `/assets/models/sword_golden.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | Royal blade & shrine trophy | Gold-hilted straight blade |
| `/assets/models/sword_iron.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | Iron Invader weapon | Forged iron broadsword |
| `/assets/models/bow_golden.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | An Duong Vuong Magic Crossbow base | Gold winged bronze crossbow |
| `/assets/models/arrow.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | Piercing bronze bolt projectiles | Glowing golden arrow shaft |
| `/assets/models/spear.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | Citadel guards & river stake motif | Lacquered spear pole |
| `/assets/models/hammer_double.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | Stone Ogre / Boss warhammer | Heavy carved boulder hammer |
| `/assets/models/shield_golden.glb` | Modular Weapons Pack | CC0-1.0 | https://quaternius.com/packs/medievalweapons.html | Boss shoulder/armor crests | Round bronze sun shield |
| `/assets/models/banner_wall.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Co Loa red silk citadel banners | Procedural waving silk banner |
| `/assets/models/banner.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Standing war banners | Procedural pole banner |
| `/assets/models/torch.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Citadel braziers & torches | Wooden torch + glowing flame cone |
| `/assets/models/column.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Pagoda & citadel stone pillars | Fluted stone column |
| `/assets/models/arch.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Co Loa rampart gate arch | Curved red-lacquer gate arch |
| `/assets/models/rock_1.glb` | Medieval Village Pack | CC0-1.0 | https://quaternius.com/packs/medievalvillage.html | Karst limestone crag boulders | Faceted dodecahedron boulder |
| `/assets/models/rock_2.glb` | Medieval Village Pack | CC0-1.0 | https://quaternius.com/packs/medievalvillage.html | Summit floating rock clusters | Faceted dodecahedron boulder |
| `/assets/models/statue_horse.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Thanh Giong iron-horse shrine | Procedural stone plinth |
| `/assets/models/vase.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Breakable village clay jars | Lathe terracotta jar |
| `/assets/models/bell_tower.glb` | Medieval Village Pack | CC0-1.0 | https://quaternius.com/packs/medievalvillage.html | Citadel watchtower landmark | Multi-tier pagoda tower |
| `/assets/models/crystal.glb` | Ultimate RPG Pack | CC0-1.0 | https://quaternius.com/packs/ultimaterpg.html | Boss weakness core & spirit pickups | Glowing octahedron crystal |
| `/assets/models/spikes.glb` | Modular Dungeons Pack | CC0-1.0 | https://quaternius.com/packs/modulardungeon.html | Bach Dang river stake cluster base | Tapered wooden stakes |

## PBR Textures & HDRI (1K) — Poly Haven (CC0-1.0)
API: `https://api.polyhaven.com/files/<asset_id>`

| Local Path | Asset Page | License | Usage | Fallback |
| --- | --- | --- | --- | --- |
| `/assets/textures/bamboo_diff.jpg` | https://polyhaven.com/a/bamboo_wall | CC0-1.0 | Bamboo bridges, palisades & huts | Canvas bamboo culm pattern |
| `/assets/textures/bamboo_nor.jpg` | https://polyhaven.com/a/bamboo_wall | CC0-1.0 | Normal detail for bamboo surfaces | Flat normal |
| `/assets/textures/roof_tiles_diff.jpg` | https://polyhaven.com/a/roof_tiles | CC0-1.0 | Curved terracotta pagoda roofs | Canvas ribbed terracotta tile texture |
| `/assets/textures/roof_tiles_nor.jpg` | https://polyhaven.com/a/roof_tiles | CC0-1.0 | Normal map for pagoda tiles | Flat normal |
| `/assets/textures/mossy_stone_diff.jpg` | https://polyhaven.com/a/mossy_stone_wall | CC0-1.0 | Co Loa Citadel mossy laterite ramparts | Canvas mossy stone masonry |
| `/assets/textures/mossy_stone_nor.jpg` | https://polyhaven.com/a/mossy_stone_wall | CC0-1.0 | Normal map for citadel stone | Flat normal |
| `/assets/textures/cliff_diff.jpg` | https://polyhaven.com/a/cliff_side | CC0-1.0 | Mount Tan Vien limestone crags | Canvas stratified rock |
| `/assets/textures/qwantani_sunset_1k.hdr` | https://polyhaven.com/a/qwantani_sunset | CC0-1.0 | Golden-hour environment IBL lighting | Gradient sky dome + hemisphere light |

## Additional Discovered References (for future expansion)
- Poly Haven `large_sandstone_blocks_01`: https://polyhaven.com/a/large_sandstone_blocks_01 (CC0)
- Poly Haven `mossy_rock`: https://polyhaven.com/a/mossy_rock (CC0)
- AmbientCG `RoofingTiles012B`: https://ambientcg.com/view?id=RoofingTiles012B (CC0)
- AmbientCG `Rock063`: https://ambientcg.com/view?id=Rock063 (CC0)
- Poly Pizza Bamboo by Poly by Google: https://poly.pizza/m/auVD_m-ugF0
- Poly Pizza Pagoda by Poly by Google: https://poly.pizza/m/1zS7ucaAd4J
- Poly Pizza Crossbow by CreativeTrio: https://poly.pizza/m/kHb0kA11oD
- Poly Pizza Katana by Nick Ladd: https://poly.pizza/m/7Ly4_Ou8HXK
