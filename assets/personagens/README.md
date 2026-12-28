# Assets de Personagens — Mortal-Kode (TADS Edition)

Este diretório armazena os retratos, previews e sprites de animação de cada personagem cadastrado no jogo.

## Estrutura de pastas

```text
assets/personagens/
├── README.md
├── personagem_01/
│   ├── portrait.png        (retrato exibido na grade de seleção)
│   ├── preview.png         (arte/sprite ampliado exibido no pedestal lateral)
│   ├── idle/               (opcional: frames com qualquer quantidade)
│   │   ├── 01.png
│   │   └── 02.png
│   ├── walk/
│   ├── jump/
│   ├── crouch/
│   ├── punch/
│   ├── kick/
│   ├── special/
│   ├── block/
│   ├── hurt/
│   ├── victory/
│   └── defeat/
├── personagem_02/
├── personagem_03/
├── personagem_04/
└── personagem_XX/          (novos personagens)
```

> **Compatibilidade:** enquanto as imagens ainda não forem adicionadas, a tela de seleção usa placeholders estilizados automaticamente e não gera erros de execução. Assim que você salvar `portrait.png` ou `preview.png` dentro da pasta do personagem, o `CharacterLoader` (`js/characterLoader.js`) carrega e substitui o placeholder automaticamente.

## Dimensões recomendadas

- **`portrait.png`**: proporção próxima de `1:1` ou `4:5` (ex.: `112×120 px` ou `224×240 px`, fundo escuro ou transparente). A tela usa `object-fit: cover` com `object-position: top center` para preservar a proporção sem deformação.
- **`preview.png`**: sprite em pé com fundo transparente (ex.: `160×184 px` ou maior). A tela usa `object-fit: contain` alinhado à base do pedestal.
- **Frames de animação**: qualquer resolução consistente por personagem. O `CharacterLoader` **não exige** que todos os personagens ou animações tenham o mesmo número de frames.

### Frames dos golpes novos (opcional)

Os 8 lutadores têm estas pastas extras, em `.webp`: `uppercut/` (3), `hook/` (2), `lowkick/` (2), `axe/` (2), `sweep/` (3) e `taunt/` (2). Para um personagem novo, use `...buildMoveFrames("pasta_do_personagem")` dentro de `animations` no `js/characterRoster.js`. Sem elas, o jogo usa os frames de `punch`, `kick` e `victory`.

## Como adicionar um novo personagem

1. Crie uma nova pasta em `assets/personagens/personagem_05/` e adicione os arquivos desejados (`portrait.png`, `preview.png` e pastas/frames de animação).
2. Abra `js/characterRoster.js` e adicione o registro dentro do array `ADDITIONAL_CHARACTERS`:

```javascript
const ADDITIONAL_CHARACTERS = [
  {
    id: "personagem_05",
    code: "05",
    name: "NOME DO PERSONAGEM",
    portrait: "assets/personagens/personagem_05/portrait.png",
    preview: "assets/personagens/personagem_05/preview.png",
    description: "Breve descrição do estilo ou características do lutador.",
    color: "#9b59b6",
    accentColor: "#d291ff",
    specialName: "Nome do Especial",
    stats: {
      maxHealth: 100,
      walkSpeed: 230.0,
      jumpForce: 520.0,
      punchDamage: 8,
      kickDamage: 12,
      specialDamage: 20
    },
    animations: {
      idle: [
        "assets/personagens/personagem_05/idle/01.png",
        "assets/personagens/personagem_05/idle/02.png"
      ],
      walk: [
        "assets/personagens/personagem_05/walk/01.png",
        "assets/personagens/personagem_05/walk/02.png",
        "assets/personagens/personagem_05/walk/03.png"
      ],
      punch: [],
      kick: [],
      special: [],
      block: [],
      hurt: [],
      victory: [],
      defeat: []
    },
    playable: true
  }
];
```

3. Salve e recarregue `index.html`.
   - O **slot 05** na matriz deixa de aparecer como `VAZIO / RESERVADO` e passa a exibir automaticamente o novo lutador.
   - Se mais de 12 personagens forem cadastrados, novas linhas são criadas automaticamente na grade mantendo o alinhamento e a proporção das células.
   - O `GameManager` (`js/gameManager.js`) e o motor de combate (`js/game.js`) recebem automaticamente o personagem escolhido e o pacote `f.assets` carregado pelo `CharacterLoader`.

## Como adicionar uma skin

Skins são visuais alternativos de um personagem que já existe. Elas trocam **só a aparência** (imagens, cores e textos): vida, velocidade e dano são sempre os do personagem.

1. Coloque os arquivos em `assets/personagens/<personagem>/skins/<skin>/`, com a mesma estrutura de um personagem (`portrait.png`, `preview.png` e uma pasta por animação).
2. Em `js/characterRoster.js`, adicione a skin na lista `skins` do personagem (veja a Jamily como exemplo):

```javascript
skinName: "Original", // rótulo do visual padrão (opcional)
skins: [
  {
    id: "beatriz",
    name: "Beatriz",
    portrait: "assets/personagens/jamily/skins/beatriz/portrait.png",
    preview: "assets/personagens/jamily/skins/beatriz/preview.png",
    color: "#a3182b",             // opcional
    accentColor: "#ff5a63",       // opcional
    specialName: "Rajada Escarlate", // opcional
    animations: {
      idle: buildFrames("jamily/skins/beatriz", "idle", 4),
      walk: buildFrames("jamily/skins/beatriz", "walk", 6)
      // ...demais animações
    }
  }
]
```

- Pode cadastrar quantas skins quiser. O que a skin não declarar é herdado do personagem.
- O seletor de skin aparece sozinho na tela de seleção quando o personagem tem mais de uma. Teclas: `G` (Jogador 1) e `Num2` ou `K` (Jogador 2), ou clique/toque nas setas do painel.
- No modo online, quem cria a sala escolhe os lutadores e as skins dos dois lados.

## Regras de carregamento (`js/characterLoader.js`)

- Funciona tanto abrindo `index.html` via `file://` quanto em servidor HTTP local (sem `fetch()`, sem CORS).
- Cada URL carregada é armazenada em cache em memória (`Map`).
- Se `portrait.png` estiver ausente, tenta usar o primeiro frame de `animations.idle`.
- Se `preview.png` estiver ausente, tenta `animations.idle[0]` e depois `portrait.png`.
- Em `loadCharacterAssets(entry)`, todas as chaves de `entry.animations` (inclusive chaves customizadas) são carregadas de forma independente, preservando arrays vazios ou com quantidades variadas de frames.
