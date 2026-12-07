# Assets

Everything in the game is generated at runtime. No third-party models, textures, icons or audio ship in this repo, so there is nothing to license or attribute.

| What | How |
| --- | --- |
| Terrain, trees, rocks | Procedural geometry (`src/world/world.js`) |
| Heroes (Ember, Gale, Rocky) | Primitive meshes + accessories (`src/entities/characters.js`) |
| Enemies | Merged primitive geometry with vertex colors (`src/entities/models.js`) |
| Particles, damage numbers | Instanced boxes, DOM overlay (`src/fx/fx.js`) |
| SFX and music | WebAudio oscillators and noise (`src/audio/sfx.js`) |
| Card icons | Unicode emoji (rendered by the OS font) |

If you later add CC0 glTF models or icon packs, list each file with its source URL and licence here.
