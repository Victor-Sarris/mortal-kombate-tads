# Mortal Kode — Versão Web (HTML5, CSS3 e JavaScript Vanilla)

Migração fiel do protótipo **Mortal Kode** originalmente desenvolvido na
**Godot Engine 4.7** (`project.godot`, `scenes/Main.tscn` e `src/*.gd`) para
HTML5, CSS3, Canvas API e JavaScript puro (sem frameworks).

## Como executar

1. Extraia a pasta `mortal-kode-web/`.
2. Abra o arquivo `index.html` diretamente em qualquer navegador moderno
   (Chrome, Edge, Brave, Firefox ou Safari).
   - Não requer servidor local, build ou instalação de dependências.
   - Opcionalmente, pode ser servido via `python -m http.server 8000` ou Live Server.

## Controles

| Ação     | Jogador 1    | Jogador 2    |
|----------|--------------|--------------|
| Andar    | `A` / `D`    | `←` / `→`    |
| Pular    | `W`          | `↑`          |
| Agachar  | `S`          | `↓`          |
| Soco     | `F`          | `Numpad 1`   |
| Chute    | `G`          | `Numpad 2`   |
| Defesa   | `H`          | `Numpad 3`   |
| Especial | `S` + `F`    | `↓` + `Numpad 1` |

Reiniciar a partida na tela final: **`Enter`**.

> Sem teclado numérico? Edite `INPUT_MAP` em `js/gameManager.js` (equivalente a
> `_setup_inputs()` em `src/GameManager.gd`) e troque `Numpad1`, `Numpad2` e
> `Numpad3` pelos códigos físicos desejados (por exemplo `KeyJ`, `KeyK`, `KeyL`).

> Para trocar os lutadores padrão (`p1Index: 0`, `p2Index: 1`), edite
> `js/gameManager.js`. Para editar nomes, cores ou especiais, altere
> `js/roster.js` (equivalente a `src/Roster.gd`).

## Estrutura do projeto

```text
mortal-kode-web/
├── index.html          Ponto de entrada, palco 640×360 e camada HUD
├── assets/
│   └── README.md       Observação sobre ausência de mídia no protótipo original
├── css/
│   ├── style.css       Reset, viewport centralizado e letterbox preto
│   └── game.css        Palco escalado, Canvas pixelado e HUD sobreposto
├── js/
│   ├── fighterData.js  Modelo FighterData e utilitários de cor da Godot
│   ├── roster.js       Lista de personagens placeholder (4 lutadores)
│   ├── collision.js    Geometria Rect2, interseção AABB e colisão com o chão
│   ├── combat.js       Frame data dos golpes, knockback e cálculo de dano
│   ├── input.js        InputMap por código físico (pressed / justPressed)
│   ├── gameManager.js  Configuração global, índices do roster e teclas
│   ├── player.js       Classe Fighter (máquina de 8 estados, física e sinais)
│   ├── renderer.js     Renderização Canvas 2D respeitando z_index original
│   ├── ui.js           Barras de vida e textos do CanvasLayer
│   ├── game.js         Loop fixo 60 Hz e fases de round/partida
│   └── main.js         Inicialização da aplicação
└── README.md           Documentação da migração
```

## Mapeamento Godot → Web

| Origem (Godot 4.7)      | Destino (Web)                               | Responsabilidade |
|-------------------------|---------------------------------------------|------------------|
| `project.godot`         | `css/style.css`, `css/game.css`, `js/renderer.js` | Resolução lógica `640×360`, proporção 16:9 (`viewport`), filtro pixelado |
| `scenes/Main.tscn`      | `index.html`                                | Cena raiz vazia montada por código |
| `src/FighterData.gd`    | `js/fighterData.js`                         | Ficha de atributos e golpes do lutador |
| `src/Roster.gd`         | `js/roster.js`                              | Os 4 lutadores placeholder (`LUTADOR 1` a `4`) |
| `src/GameManager.gd`    | `js/gameManager.js` + `js/input.js`         | Autoload global, `p1Index`/`p2Index`, `roundsToWin = 2` e `InputMap` |
| `src/Fighter.gd`        | `js/player.js` + `js/combat.js` + `js/collision.js` | FSM (`IDLE`..`KO`), gravidade, pulo, golpes, hit/hurtbox, defesa e sinais |
| `src/Main.gd`           | `js/game.js` + `js/renderer.js` + `js/ui.js`| Fundo, chão, spawn, HUD, `INTRO` / `FIGHT` / `ROUND_OVER` / `MATCH_OVER` |
| `src/*.uid`             | Não aplicável                               | Identificadores internos do editor Godot |

## Decisões técnicas

1. **Scripts clássicos com namespace (`window.MortalKode`) em vez de ES Modules:**
   permite abrir `index.html` diretamente via `file://` sem bloqueios de CORS nos
   navegadores modernos, mantendo a separação modular.
2. **Escala CSS `transform: scale(...)` sobre palco fixo `640×360`:** replica
   exatamente o `stretch/mode="viewport"` da Godot, mantendo posições de barras,
   fontes e traçado preto (`-webkit-text-stroke: 6px #000; paint-order: stroke fill;`)
   proporcionais em qualquer tamanho de janela.
3. **Fixed timestep de 60 Hz (`FIXED_DT = 1/60`) + filas de `justPressed` separadas:**
   replica a separação entre `_physics_process` e `_process` da Godot, evitando
   perda do `Enter` em monitores de alta taxa de atualização e divergências de física.
4. **Ordenação por camadas `z_index` no Canvas:** desenha fundo (`-10`), chão (`-5`),
   todos os corpos (`1`) e depois todos os indicadores de rosto/golpe (`2`).

## Status da migração

### Migrado (100% do código Godot existente)
- Física com gravidade `1400`, desacelerações por estado e colisão com chão em `y = 300`.
- Máquina de 8 estados: `IDLE`, `WALK`, `CROUCH`, `JUMP`, `ATTACK`, `BLOCK`, `HURT`, `KO`.
- Soco (`0.06/0.06/0.14s`, dano `8`), chute (`0.10/0.08/0.22s`, dano `12`) e especial (`0.14/0.12/0.30s`, dano `20` no roster).
- Defesa direcional (`25%` do dano arredondado, knockback `120`, sem stun).
- Cores de estado (`HURT` lerp `0.6` com branco, `BLOCK` escurecido `0.35`, `KO` escurecido `0.55`).
- Barras de vida drenando para lados opostos, nomes com 3 espaços e placar `[wins]`.
- Fluxo de rounds melhor de 3: `ROUND X` (1.0s) → `FIGHT!` (0.7s) → luta → `K.O.` (2.2s) → próximo round ou tela de vitória + `ENTER`.

### Pendente (presente apenas no `escopo_projeto.md` / `README.md`, ainda não implementado na Godot)
- Tela de título e menu principal.
- Tela de seleção de personagem (os 4 lutadores existem em `roster.js`, mas o padrão é P1=`0` e P2=`1`).
- IA simples para modo 1 jogador.
- Sprites em pixel art, cenários ilustrados, efeitos sonoros e música.

## Comportamentos originais preservados (peculiaridades do protótipo)

- **Sem paredes laterais:** o chão físico cobre `x ∈ [-320, 960]` (largura `VIEW_W * 2`), permitindo que lutadores saiam da tela ou caiam após as bordas.
- **Agachamento cosmético:** reduz a altura visual do corpo para `60%`, mas `getBodyRect()` (hurtbox) continua `46×96` e o indicador de rosto (`_face`) permanece em `-BODY_H/2 + 12`.
- **Chip damage letal:** dano reduzido da defesa (`25%`) pode zerar a vida e disparar `K.O.`.
- **Regras de pulo:** não há ataque, defesa ou mudança de direção do rosto (`facing`) no ar.
- **P2 no Numpad:** sem teclas alternativas pré-configuradas, seguindo `GameManager.gd`.
