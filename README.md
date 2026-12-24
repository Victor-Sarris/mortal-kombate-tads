# Mortal-Kombate TADS

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Canvas API](https://img.shields.io/badge/Canvas-API-00FF88?style=for-the-badge)
![Code License](https://img.shields.io/badge/Código-MIT-blue?style=for-the-badge)
![Assets License](https://img.shields.io/badge/Assets-CC%20BY--NC%204.0-orange?style=for-the-badge)

Jogo de luta arcade 2D inspirado nos clássicos dos anos 90 com temática de **Análise e Desenvolvimento de Sistemas (TADS)** — desenvolvido em **HTML5, CSS3, Vanilla JavaScript e Canvas API**, sem frameworks externos.

> _"Do código ao combate. Que comece a batalha!"_

---

## Funcionalidades

- **Tela inicial estilo arcade** com navegação via clique, `Enter` ou `Espaço` (`welcome.js`).
- **Seleção de personagens (P1 vs. P2)** com grade, retratos, prévia e painel de informações (`characterSelect.js`).
- **Skins por personagem**: troque o visual ainda na seleção, sem mudar os atributos de luta (`characterRoster.js`, `characterSelect.js`).
- **Sistema modular de sprites** com carregamento dinâmico por ação (`characterLoader.js`, `characterRoster.js`).
- **Combate 2D em Canvas API** com detecção de colisão, estados de lutador e interface de batalha (`combat.js`, `collision.js`, `player.js`, `renderer.js`, `ui.js`).
- **Gerenciamento centralizado de estados e áudio** (`gameManager.js`, `game.js`, `audio.js`).
- **Cenários personalizados** ambientados em locais do cotidiano universitário (`assets/cenarios/`).

---

## Personagens e Cenários

### Lutadores disponíveis

| Personagem  | Pasta                         | Retrato / Preview             | Animações                                                                                                                                      |
| ----------- | ----------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sarris**  | `assets/personagens/sarris/`  | `portrait.png`, `preview.png` | `idle` (5), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (5), `hurt` (5), `defeat` (5), `victory` (5) |
| **Sabrina** | `assets/personagens/sabrina/` | `portrait.png`, `preview.png` | `idle` (4), `walk` (6), `jump` (5), `crouch` (5), `block` (4), `punch` (6), `kick` (5), `special` (4), `hurt` (5), `defeat` (5), `victory` (5) |

Cada lutador também mantém o arquivo `spritesheet_original.png` e um `README.txt` próprio com detalhes do conjunto de sprites.

### Cenários (`assets/cenarios/`)

- `biblioteca.png` — Biblioteca
- `estacionamento.png` — Estacionamento
- `estacionamento02.png` — Estacionamento (variação 02)
- `igreja.png` — Igreja

---

## Como Executar Localmente

Por utilizar carregamento dinâmico de imagens e módulos via navegador, prefira rodar o projeto com um servidor HTTP local (evita bloqueios de CORS ao carregar assets).

### 1. Clone o repositório

```bash
git clone https://github.com/Victor-Sarris/mortal-kombate-tads.git
cd mortal-kombate-tads
```

### 2. Suba um servidor local

- **VS Code (recomendado):** abra a pasta no editor, ative a extensão **Live Server** e clique em _Go Live_ no arquivo `index.html`.
- **Python 3:**
  ```bash
  python -m http.server 5500
  ```
  Depois acesse `http://localhost:5500` no navegador.
- **Node.js (`npx`):**
  ```bash
  npx serve .
  ```

### 3. Modo Multiplayer Online (opcional)

Para jogar em rede (duas abas, LAN ou internet), suba o servidor WebSocket incluído na pasta `server/`:

```bash
cd server
npm install
npm start
```

Depois clique em **ONLINE** na tela de seleção de personagens para criar ou entrar em uma sala com código de 4 caracteres. Para publicar o servidor na nuvem com `wss://` (Fly.io em São Paulo, Render ou Railway), siga o passo a passo em [`server/README.md`](server/README.md).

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
├── index.html                  # Estrutura principal e carregamento dos módulos
├── license.md                  # Licenciamento duplo (MIT + CC BY-NC 4.0)
├── README.md                   # Documentação principal
├── server/
│   ├── server.js               # Servidor WebSocket (Node.js + ws) para salas 1v1
│   ├── package.json            # Dependências do servidor
│   ├── Dockerfile              # Imagem pronta para deploy em nuvem
│   ├── fly.toml                # Configuração Fly.io (região São Paulo - gru)
│   └── README.md               # Guia de execução local, LAN e deploy
├── css/
│   ├── style.css               # Estilos globais
│   ├── welcome.css             # Tela inicial arcade
│   ├── characterSelect.css     # Tela de seleção de personagens
│   ├── online.css              # Modal e badge do modo Multiplayer Online
│   └── game.css                # Arena, HUD e layout de combate
├── js/
│   ├── main.js                 # Ponto de entrada da aplicação
│   ├── gameManager.js          # Fluxo entre telas e estados globais
│   ├── welcome.js              # Lógica da tela inicial
│   ├── characterSelect.js      # Lógica da seleção de lutadores
│   ├── characterLoader.js      # Carregamento dinâmico de sprites
│   ├── characterRoster.js      # Registro do elenco disponível
│   ├── fighterData.js          # Metadados e atributos dos lutadores
│   ├── roster.js               # Definições complementares de elenco
│   ├── game.js                 # Loop principal da partida
│   ├── player.js               # Entidade, estados e animações do lutador
│   ├── input.js                # Leitura e mapeamento de teclado
│   ├── combat.js               # Regras de golpe, dano e especial
│   ├── collision.js            # Hitboxes e colisões
│   ├── renderer.js             # Renderização no Canvas API
│   ├── ui.js                   # HUD, barras de vida e cronômetro
│   ├── ai.js                   # Inteligência artificial (CPU Fácil/Médio/Difícil)
│   ├── network.js              # Cliente WebSocket e lobby Online 1v1
│   └── audio.js                # Controle de trilha e efeitos sonoros
└── assets/
    ├── favicon.ico
    ├── README.md
    ├── cenarios/
    │   ├── biblioteca.png
    │   ├── estacionamento.png
    │   ├── estacionamento02.png
    │   └── igreja.png
    └── personagens/
        ├── README.md
        ├── sarris/
        └── sabrina/
```

---

## Como Adicionar um Novo Personagem

1. Siga o guia em [`assets/personagens/README.md`](assets/personagens/README.md) para padronizar pastas e frames numerados (`01.png`, `02.png`, ...).
2. Adicione `portrait.png` e `preview.png` dentro da nova pasta em `assets/personagens/<nome>/`.
3. Cadastre o personagem nos arquivos de elenco e dados (`js/characterRoster.js`, `js/fighterData.js` e `js/roster.js`).
4. Teste todas as animações e colisões diretamente no navegador.

---

## Como Contribuir

1. Faça um **fork** do repositório.
2. Crie uma branch para sua melhoria ou correção:
   ```bash
   git checkout -b feat/meu-novo-lutador
   ```
3. Faça o commit das alterações seguindo o padrão do projeto:
   ```bash
   git commit -m "feat: adiciona novo personagem ao elenco"
   ```
4. Envie para o seu fork (`git push origin feat/meu-novo-lutador`) e abra um **Pull Request**.

---

## Licença

Este projeto utiliza **licenciamento duplo**, conforme detalhado em [`license.md`](license.md):

- **Código-fonte (`index.html`, `js/`, `css/`):** licenciado sob a **Licença MIT**.
- **Assets visuais e sonoros (`assets/`):** licenciados sob a **Creative Commons Atribuição-NãoComercial 4.0 Internacional ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.pt-br))** — o uso comercial é proibido, exige-se atribuição aos autores e devem ser respeitados os direitos de imagem das pessoas retratadas nos personagens.
