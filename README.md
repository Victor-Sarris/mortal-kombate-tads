# Mortal-Kode — TADS Edition | IFPI.

Jogo de luta arcade 2D inspirado nos clássicos dos anos 90 com temática de **Análise e Desenvolvimento de Sistemas (TADS)** — desenvolvido em **HTML5, CSS3, Vanilla JavaScript e Canvas API**, sem frameworks externos, com suporte a **PC, celular (touch)** e **multiplayer online 1v1 via WebSocket**.

> _"Do código ao combate. Que comece a batalha!"_

**[Jogar agora no navegador (GitHub Pages)](https://victor-sarris.github.io/mortal-kombate-tads/)**

---

## Funcionalidades

- **Tela inicial estilo arcade** com navegação via clique, `Enter` ou `Espaço` (`welcome.js`).
- **Seleção de personagens (P1 vs. P2)** com grade, retratos, prévia e painel de informações (`characterSelect.js`).
- **Skins por personagem**: troque o visual ainda na seleção, sem mudar os atributos de luta (`characterRoster.js`, `characterSelect.js`).
- **Sistema modular de sprites** com carregamento dinâmico por ação (`characterLoader.js`, `characterRoster.js`).
- **Combate 2D em Canvas API** com detecção de colisão, estados de lutador e interface de batalha (`combat.js`, `collision.js`, `player.js`, `renderer.js`, `ui.js`).
- **Gerenciamento centralizado de estados e áudio** (`gameManager.js`, `game.js`, `audio.js`).
- **Trilha sonora sorteada**: uma música na introdução e na seleção, outra a cada partida (`music.js`).
- **Cenários personalizados** ambientados em locais do cotidiano universitário (`assets/cenarios/`).
- **Combos e golpes exclusivos**: 3 combos, 3 especiais e 1 super por lutador, com quebra-combo, defesa perfeita e finalização (`moves.js`, `player.js`, `finishers.js`).
- **Objetos e itens no mapa**: dá para quebrar, chutar no rival e pegar itens (`arenaObjects.js`).
- **Cenários vivos**: dia, pôr do sol e noite, chuva, bichos, plateia e enfeites de época (`stageLife.js`).
- **5 modos**: 2P local, CPU, Arcade (com chefão), Sobrevivência e Treino (`campaign.js`, `ai.js`).
- **Extras**: lista de golpes, como jogar, 16 conquistas, recordes e opções (`extras.js`, `save.js`).
- **Easter eggs** espalhados pelo jogo (`secrets.js`).
- **Suporte a controle (Gamepad API)** plug-and-play para P1 e P2, funcionando em paralelo com teclado e touch, com avisos na tela ao conectar/desconectar (`gamepad.js`).
- **Multiplayer online 1v1 sincronizado**: seleção de lutador e skin em tempo real também para o Jogador 2 (Guest), com heartbeat WebSocket e limpeza automática de salas inativas (`network.js`, `server/server.js`).
- **Testes automatizados e CI**: suíte em Node.js validando combate, colisões, movesets, online, sintaxe e assets (`tests/`, `.github/workflows/tests.yml`).

---

## Personagens e Cenários

### Lutadores disponíveis (8 de 12 slots)

| Código | Personagem      | Pasta                             | Golpe Especial    | Velocidade / Pulo | Animações                                                                                                                                      |
| :----: | :-------------- | :-------------------------------- | :---------------- | :---------------: | :--------------------------------------------------------------------------------------------------------------------------------------------- |
|  `01`  | **Sarrís**      | `assets/personagens/sarris/`      | Golpe Sarrís      |   `230` / `520`   | `idle` (5), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (5), `hurt` (5), `defeat` (5), `victory` (5) |
|  `02`  | **Sabrina**     | `assets/personagens/sabrina/`     | Flecha Sombria    |   `240` / `530`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |
|  `03`  | **Isac**        | `assets/personagens/isac/`        | Golpe da Raposa   |   `240` / `530`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |
|  `04`  | **Jamily**      | `assets/personagens/jamily/`      | Rajada Verde      |   `240` / `530`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |
|  `05`  | **Izaque**      | `assets/personagens/izaque/`      | Loop Nerd         |   `230` / `520`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |
|  `06`  | **Yasmim**      | `assets/personagens/yasmim/`      | Rajada Rubra      |   `235` / `525`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |
|  `07`  | **Pedro Lucas** | `assets/personagens/pedro_lucas/` | Macaxera          |   `235` / `525`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |
|  `08`  | **James**       | `assets/personagens/james/`       | Salada Flamejante |   `235` / `525`   | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |

Cada visual tem também os frames dos golpes novos, em `.webp`: `uppercut` (3), `hook` (2), `lowkick` (2), `axe` (2), `sweep` (3) e `taunt` (2).

Cada pasta de lutador inclui ainda `portrait.png`, `preview.png`, `README.txt` e sprites de projétil em `projectile/` (prontos para futura integração de ataques à distância).

### Cenários (`assets/cenarios/`)

- **Estacionamento** — `estacionamento.png`
- **Estacionamento 02** — `estacionamento02.png`
- **Biblioteca** — `biblioteca.png`
- **Igreja** — `igreja.png`
- **Sala 404** — `servidores.webp` (arena secreta, precisa ser liberada)
- **Aleatório** — sorteia automaticamente uma das 4 arenas ao iniciar a partida.

### Trilha sonora (`assets/sonoros/`)

- **Introdução e seleção:** `8-bit_track.mp3` (70% de chance) ou `music_introduction.mp3` (30%).
- **Luta:** `battle1.mp3`, `battle2.mp3` ou `asphalt-authority-batte3.mp3`, com a mesma chance e sem repetir a da partida anterior.

As listas, as chances, os volumes e o trecho que se repete em cada faixa ficam no topo de [`js/music.js`](js/music.js). Os sons de impacto (soco, chute, gancho, agarrão, defesa, queda...) são criados pelo próprio jogo em [`js/hitSounds.js`](js/hitSounds.js), sem arquivos.

---

## Controles

### Menus e Sistema

| Tela / Ação                                      | Entrada (PC)                          | Entrada (Celular)             |
| :----------------------------------------------- | :------------------------------------ | :---------------------------- |
| **Iniciar (`PRESS START`)**                      | Clique, `Enter` ou `Espaço`           | Toque na tela                 |
| **Selecionar lutador (P1 / P2)**                 | `WASD` (P1) · `Setas` (P2)            | Toque direto no card          |
| **Confirmar seleção / Iniciar luta**             | `Enter` ou botão **LUTAR**            | Botão **LUTAR**               |
| **Alternar modo de jogo / arena**                | Botões na tela / `Tab` / `C`          | Toque nos seletores           |
| **Extras (golpes, conquistas, opções)**          | `X` ou botão **EXTRAS**               | Botão **EXTRAS**              |
| **Pausar / Voltar**                              | `Esc`                                 | Botão `PAUSA`                 |
| **Reiniciar após fim da partida**                | `Enter`                               | Botão `OK`                    |
| **Alternar som** (tudo / só efeitos / desligado) | `M` ou botão **SOM** (na luta, pause antes) | Botão **SOM** ou menu de pausa |
| **Alternar Tela Cheia**                          | `Alt + Enter` ou botão **TELA CHEIA** | Botão **TELA CHEIA** / `TELA` |

### Combate

| Ação                                        | Jogador 1 (PC)  |      Jogador 2 (PC)       | Celular (Touch)  |
| :------------------------------------------ | :-------------: | :-----------------------: | :--------------: |
| **Mover / Pular / Agachar**                 | `W` `A` `S` `D` |      `↑` `←` `↓` `→`      | D-Pad (esquerda) |
| **Soco**                                    |       `F`       |     `J` ou `Numpad 1`     |   Botão `SOCO`   |
| **Chute**                                   |       `G`       |     `K` ou `Numpad 2`     |  Botão `CHUTE`   |
| **Defesa**                                  |       `H`       |     `L` ou `Numpad 3`     |   Botão `DEF`    |
| **Golpe Especial** _(consome 1/3 da barra)_ |  `E` ou `F + G` | `U`, `Numpad 0` ou `J + K` |   Botão `ESP`    |
| **Super** _(barra cheia)_ / **Quebra-combo** |      `Q`       |     `I` ou `Numpad 5`     |  Botão `SUPER`   |
| **Provocar**                                |       `R`       |     `O` ou `Numpad 4`     |   Botão `PROV`   |

### Controle (Gamepad API — Xbox / PlayStation / genéricos)

Controles USB/Bluetooth funcionam de forma plug-and-play para **P1** e **P2**, em paralelo com teclado e touch ([`js/gamepad.js`](js/gamepad.js)).

| Controle | Na Luta | Nos Menus / Seleção |
| :--- | :--- | :--- |
| **D-Pad / Analógico Esq.** | Mover / Pular / Agachar | Navegar (com repetição suave) |
| **X / Quadrado** | Soco | Confirmar lutador |
| **A / X (PS)** | Chute | Confirmar / Iniciar |
| **B / Círculo** | Defesa | Desfazer / Voltar / Fechar |
| **Y / Triângulo** | Golpe Especial | Trocar Skin |
| **RB / R1** | Defesa (ombro) | Trocar Arena |
| **LB / L1** | Agarrão (Soco + Defesa) | Trocar Modo (2P / CPU / Arcade / Sobrevivência / Treino) |
| **RT / R2** | Super / Quebra-combo | Trocar Arena |
| **LT / L2** | Provocar | — |
| **Start / Options** | Pausar (ou Reiniciar no fim da luta) | Iniciar / Lutar |
| **Back / Select / Share** | Voltar (no fim da luta) | Voltar / Abrir Como Jogar |

### Técnicas

| Técnica             | Como fazer                                                                       |
| :------------------ | :------------------------------------------------------------------------------- |
| **Gancho**          | Baixo + soco. Joga o rival para cima e pega quem está pulando                    |
| **Rasteira**        | Baixo + chute. Só dá para defender abaixado                                      |
| **Agarrão**         | Soco + defesa juntos. Fura a defesa                                              |
| **Dash**            | Dois toques rápidos para frente ou para trás                                     |
| **Combo aéreo**     | Continue batendo no rival enquanto ele está no ar                                |
| **Defesa perfeita** | Aperte a defesa na hora exata do golpe: não perde nada e desequilibra o rival    |
| **Try / Catch**     | Apanhando num combo, aperte SUPER para escapar (gasta 2/3 da barra)              |
| **Levantar rápido** | Caído, segure cima ou defesa                                                     |
| **Finalização**     | No último round, quando aparecer **FINALIZA!**, aperte SUPER                     |

### Combos, especiais e supers

| Personagem | Combos | Frente + especial | Baixo + especial | Super |
| :-- | :-- | :-- | :-- | :-- |
| **Sarrís** | HELLO WORLD: soco › soco › chute<br>STACK OVERFLOW: soco › chute › ↓soco<br>COMMIT E PUSH: chute › chute › soco › soco › chute | COMMIT DIRETO | ESCALADA | DEPLOY EM PRODUÇÃO |
| **Sabrina** | SELECT TUDO: soco › chute › chute<br>DROP TABLE: soco › soco › ↓soco<br>INNER JOIN: chute › soco › chute › soco | ALT + TAB | FIREWALL | INJEÇÃO DE SQL |
| **Isac** | GIT CLONE: chute › soco › chute<br>SALTO DA RAPOSA: chute › chute › ↓soco<br>HOTFIX DE SEXTA: soco › soco › chute › soco › chute | BOTE DA RAPOSA | TRÊS CAUDAS | RAPOSA EM CHAMAS |
| **Jamily** | IF / ELSE: soco › chute › soco<br>RAIZ QUADRADA: soco › soco › ↓chute<br>TRONCO E FOLHAS: chute › chute › soco › ↓soco | FORK | RAIZ DO SISTEMA | FORÇA BRUTA |
| **Izaque** | LOOP WHILE: soco › soco › soco › soco › chute<br>DO / WHILE: chute › chute › chute<br>BREAK;: soco › chute › ↓soco | SCROLL INFINITO | BREAKPOINT | LOOP INFINITO |
| **Yasmim** | SALTO DE LINHA: chute › chute › ↓chute<br>RECURSÃO: soco › soco › chute<br>BRASA VIVA: soco › chute › chute › ↓soco | CHUTE RECURSIVO | CALLBACK | SOBRECARGA RUBRA |
| **Pedro Lucas** | TOMBO NO TERMINAL: soco › soco › ↓chute<br>RAIZ FORTE: chute › soco › ↓soco<br>MANDIOCA FRITA: soco › chute › soco › chute | ARROCHO | CHUVA DE MACAXERA | MACAXERA SUPREMA |
| **James** | PRATO DO DIA: soco › soco › ↓soco<br>BANDEJÃO: chute › chute › soco<br>MOLHO ESPECIAL: soco › chute › chute › soco | FURA-FILA | MARMITA | RODÍZIO COMPLETO |

O especial normal (sem direção) é a energia de cada lutador. A mesma lista está dentro do jogo em **EXTRAS › GOLPES**, no menu de pausa e no modo Treino.

> O mapeamento físico completo das teclas está definido em [js/gameManager.js](js/gameManager.js) (`INPUT_MAP`) e processado por [js/input.js](js/input.js).

---

## Modos de Jogo

- **2P Local** — dois jogadores no mesmo teclado.
- **CPU** — contra o computador, em três dificuldades.
- **Arcade (Torre do TCC)** — cinco rivais e o chefão **BUG.EXE**. Perdeu? Dá para continuar. Zerar libera segredos.
- **Sobrevivência** — uma vida só, rivais sem fim. O jogo guarda o recorde.
- **Treino** — energia e vida infinitas, dano na tela e boneco configurável no menu de pausa.
- **Online** — sala com código, um contra um.

## Objetos, Itens e Cenário

- **Objetos:** cones, caixotes, lixeiras, vasos, isopor, livros, extintor e outros. Soco quebra, chute forte joga no rival.
- **Itens:** cajuína (vida), café (velocidade), pendrive (uma barra), pato de borracha (força) e bug (inverte os controles de quem pegar).
- **Cenário:** cada luta sorteia o horário e o clima. Em junho e dezembro as arenas ganham enfeites.
- Dá para desligar objetos e itens em **EXTRAS › OPÇÕES**.

<details>
<summary>Easter eggs (contém spoiler)</summary>

- Código clássico na tela inicial ou na seleção (`↑ ↑ ↓ ↓ ← → ← → B A`): libera a skin **Glitch** para todos.
- Digitar `404` nos menus: libera a arena **Sala 404**.
- Digitar `sudo` nos menus: liga e desliga o modo turbo.
- Tocar 7 vezes no emblema **TADS** da tela inicial: o mesmo que o código clássico, para o celular.
- Agachar do lado do caramelo: ele ganha carinho.
- Na hora do **FINALIZA!**, provocar em vez de bater.
- No console do navegador: `mk.help()`.

</details>

---

## Como Executar Localmente

Por utilizar carregamento dinâmico de imagens via navegador, execute o projeto com um servidor HTTP local (evita restrições de CORS em `file://`).

### 1. Clone o repositório

```bash
git clone https://github.com/Victor-Sarris/mortal-kombate-tads.git
cd mortal-kombate-tads
```

### 2. Suba o servidor HTTP do jogo

- **VS Code (recomendado):** abra a pasta no editor, instale a extensão **Live Server** e clique em _Go Live_ no arquivo `index.html`.
- **Python 3:**
  ```bash
  python -m http.server 5500
  ```
  Acesse `http://localhost:5500` no navegador.
- **Node.js (`npx`):**
  ```bash
  npx serve .
  ```

### 3. Modo Multiplayer Online (opcional)

Para jogar em rede (duas abas, LAN ou internet), inicie o servidor WebSocket incluído em `server/`:

```bash
cd server
npm install
npm start
```

Depois clique em **ONLINE** na tela de seleção de personagens para criar ou entrar em uma sala com código de 4 caracteres. Tanto o **Host (P1)** quanto o **Guest (P2)** podem escolher lutador, trocar skin e confirmar/desfazer em tempo real (a partida inicia assim que ambos confirmam). O servidor mantém heartbeat WebSocket (`ping`/`pong` a cada 30s) e remove automaticamente salas ociosas (15 min aguardando Guest / 30 min sem atividade). Para publicar o servidor na nuvem com `wss://` (Fly.io em São Paulo, Render ou Railway), siga o passo a passo em [`server/README.md`](server/README.md).

---

## Testes Automatizados

O projeto possui uma suíte em Node.js (`node:test`, sem dependências externas para os testes de jogo) validando combate, colisões, movesets, online e integridade de sintaxe/assets (`.webp`, cenários e músicas).

### Como executar (Node.js 18+)

```bash
# Instala a dependência ws (necessária apenas para o teste real do servidor WebSocket)
npm --prefix server install

# Roda toda a suíte
node --test tests/*.test.js
```

> Os testes também rodam automaticamente via **GitHub Actions** ([`.github/workflows/tests.yml`](.github/workflows/tests.yml)) em todo `push` e `Pull Request` nas branches `main` e `develop`.

---

## Controles

| Tela                      | Ação                            | Tecla / Entrada             |
| ------------------------- | ------------------------------- | --------------------------- |
| **Tela inicial**          | Iniciar (`PRESS START`)         | Clique, `Enter` ou `Espaço` |
| **Seleção de personagem** | Navegar (Jogador 1 / Jogador 2) | `WASD` e `Setas`            |
| **Seleção de personagem** | Confirmar escolha               | `Enter`                     |
| **Seleção de personagem** | Trocar skin (J1 / J2)           | `G` e `Num2` (ou `K`)       |
| **Seleção de personagem** | Voltar / Cancelar               | `Esc`                       |

Para consultar ou personalizar o mapeamento completo das teclas de combate (soco, chute, defesa, pulo e especial), verifique o arquivo [`js/input.js`](js/input.js).

---

## Estrutura do Projeto

```text
mortal-kombate-tads/
├── .github/workflows/
│   └── tests.yml               # CI (GitHub Actions) rodando testes em push e PR
├── index.html                  # Estrutura principal, SVGs pixel-art e scripts
├── license.md                  # Licenciamento duplo (MIT + CC BY-NC 4.0)
├── README.md                   # Documentação principal
├── tests/                      # Testes automatizados em Node.js (node:test)
│   ├── helpers.js              # Loader isolado dos módulos do jogo
│   ├── combat.test.js          # Regras de combate, defesa, cancel e scaling
│   ├── collision.test.js       # Hitboxes e colisão com o chão
│   ├── moves.test.js           # Movesets, combos e frame data
│   ├── online.test.js          # Sincronização select_sync e limpeza de salas
│   └── assets.test.js          # Sintaxe JS e integridade de WebP/cenários/MP3
├── server/
│   ├── server.js               # Servidor WebSocket (Node.js + ws), heartbeat e limpeza de salas
│   ├── package.json            # Dependências do servidor
│   ├── Dockerfile              # Imagem pronta para deploy em nuvem
│   ├── fly.toml                # Configuração Fly.io (região São Paulo - gru)
│   └── README.md               # Guia de execução local, LAN e deploy
├── css/
│   ├── style.css               # Estilos globais e suporte a tela cheia (100dvh)
│   ├── welcome.css             # Tela inicial pixel-art
│   ├── characterSelect.css     # Tela de seleção de lutadores e arenas
│   ├── online.css              # Modal e badge do modo Multiplayer Online
│   ├── extras.css              # Painel de extras e avisos de conquista
│   ├── touchControls.css       # D-Pad e botões circulares em cruz para celular
│   └── game.css                # Arena, HUD e layout de combate
├── js/
│   ├── main.js                 # Ponto de entrada e inicialização das telas
│   ├── gameManager.js          # Fluxo global, modos, arenas e INPUT_MAP
│   ├── welcome.js              # Lógica da tela inicial
│   ├── characterSelect.js      # Seleção de lutadores, modo, arena e online
│   ├── characterLoader.js      # Carregamento assíncrono de sprites por ação
│   ├── characterRoster.js      # Catálogo oficial dos 8 lutadores e grade (12 slots)
│   ├── fighterData.js          # Modelo de atributos de cada lutador
│   ├── roster.js               # Fallback legado de elenco
│   ├── game.js                 # Loop da partida, rounds, timer 99s e pausa
│   ├── player.js               # Máquina de estados, física e animações do lutador
│   ├── input.js                # InputManager (teclado + entradas virtuais touch/gamepad)
│   ├── gamepad.js              # Suporte plug-and-play a controles (Gamepad API) P1/P2
│   ├── moves.js                # Combos, especiais, supers e falas de cada lutador
│   ├── animator.js             # Escolhe o frame de cada golpe, queda e provocação
│   ├── sprites.js              # Cache das imagens de objetos, itens e bichos
│   ├── projectiles.js          # Projéteis e efeitos dos especiais
│   ├── arenaObjects.js         # Objetos quebráveis e itens do mapa
│   ├── stageLife.js            # Horário, clima, bichos, plateia e enfeites
│   ├── finishers.js            # Finalizações
│   ├── campaign.js             # Modos Arcade e Sobrevivência
│   ├── extras.js               # Golpes, como jogar, conquistas, recordes e opções
│   ├── secrets.js              # Easter eggs e avisos na tela
│   ├── save.js                 # Progresso salvo no navegador
│   ├── combat.js               # Regras de golpe, dano, hitstop e especial
│   ├── collision.js            # Hitboxes, hurtboxes e empurrão entre lutadores
│   ├── renderer.js             # Renderização no Canvas API, VFX e menu de pausa
│   ├── ui.js                   # HUD, barras de vida, especial e medalhões
│   ├── ai.js                   # Inteligência artificial da CPU (Fácil/Médio/Difícil)
│   ├── network.js              # Cliente WebSocket e sincronização Online 1v1
│   ├── touchControls.js        # Controles multi-toque para dispositivos móveis
│   ├── fullscreen.js           # Tela cheia cross-platform (PC, Android e iOS)
│   ├── music.js                # Trilha sonora: sorteio por peso, volume, repetição e retomada
│   ├── hitSounds.js            # Sons de impacto dos golpes
│   └── audio.js                # Sintetizador Web Audio (efeitos e feedback sonoro)
└── assets/
    ├── favicon.ico
    ├── README.md
    ├── cenarios/
    │   ├── biblioteca.png
    │   ├── estacionamento.png
    │   ├── estacionamento02.png
    │   ├── igreja.png
    │   └── servidores.webp     # Arena secreta
    ├── objetos/                # Objetos, itens e bichos do cenário
    ├── sonoros/                # Músicas da introdução e das lutas (.mp3)
    └── personagens/
        ├── README.md
        ├── sarris/
        ├── sabrina/
        ├── isac/
        ├── jamily/
        ├── james/
        ├── izaque/
        ├── yasmim/
        └── pedro_lucas/
```

---

## Como Adicionar um Novo Personagem

1. Siga o guia em [assets/personagens/README.md](assets/personagens/README.md) para padronizar as subpastas de animação e frames numerados (`01.png`, `02.png`, ...).
2. Adicione `portrait.png` e `preview.png` em `assets/personagens/<nome>/`.
3. Cadastre o novo lutador em [js/characterRoster.js](js/characterRoster.js) (ele ocupará automaticamente o próximo slot reservado da grade).
4. Para dar combos e golpes próprios, inclua uma entrada com o mesmo `id` em [js/moves.js](js/moves.js). Sem isso, ele usa um conjunto padrão.
5. Teste todas as animações, retratos e colisões no navegador.

---

## Como Contribuir

1. Faça um **fork** do repositório.
2. Crie uma branch para sua melhoria ou correção:
   ```bash
   git checkout -b feat/minha-melhoria
   ```
3. Faça o commit seguindo o padrão semântico do projeto:
   ```bash
   git commit -m "feat: adiciona novo personagem ao elenco"
   ```
4. Envie para o seu fork (`git push origin feat/minha-melhoria`) e abra um **Pull Request**.

---

## Licença

Este projeto utiliza **licenciamento duplo**, conforme detalhado em [license.md](license.md):

- **Código-fonte (`index.html`, `js/`, `css/`, `server/`):** licenciado sob a **Licença MIT**.
- **Assets visuais e sonoros (`assets/`):** licenciados sob a **Creative Commons Atribuição-NãoComercial 4.0 Internacional ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.pt-br))** — o uso comercial é proibido, exige-se atribuição aos autores e devem ser respeitados os direitos de imagem das pessoas retratadas nos personagens.
