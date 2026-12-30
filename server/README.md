# Mortal-Kode — Guia do Servidor Multiplayer (Node.js + ws)

Servidor WebSocket leve para partidas **1v1 online** com salas por código de 4 caracteres, heartbeat, limpeza automática de salas ociosas, limite `MAX_ROOMS` e encerramento gracioso (`SIGTERM`).

> **Servidor oficial em produção (Fly.io):**
> - **WebSocket (automático em HTTPS):** `wss://mortal-kode-ws.fly.dev`
> - **Health check:** `https://mortal-kode-ws.fly.dev/health` → `{"ok":true,"rooms":0,"clients":0}`
> - **Infraestrutura:** região **`iad`** (Ashburn, EUA), **1 única máquina** `shared-cpu-1x` (`256mb`), `auto_stop_machines = "stop"`, `min_machines_running = 0`, IPv4 compartilhado (grátis) e IPv6.

---

## 1. Rodar localmente (mesmo PC ou Wi-Fi / LAN)

### Pré-requisito
- **Node.js 20+** instalado (`node -v`).

### Passos
```bash
cd server
npm install
npm start
```

Você verá:
```text
[Mortal-Kode Server] WebSocket ativo na porta 3001
```

Para confirmar que está de pé, abra no navegador:
- `http://localhost:3001/health` → deve responder `{"ok":true,"rooms":0,"clients":0}`.

### Testar no mesmo PC (2 abas)
1. Abra o jogo em **duas abas** (via Live Server, `python -m http.server 5500` ou `npx serve .`).
2. Na tela de seleção de personagens, clique em **ONLINE** nas duas abas.
3. Em `localhost`, o campo **SERVIDOR WEBSOCKET** já vem preenchido com `ws://localhost:3001`.
4. **Aba 1**: clique em **CRIAR SALA (P1)** e copie o código de 4 caracteres (ex.: `MK4A`).
5. **Aba 2**: digite o código e clique em **ENTRAR (P2)**.
6. Ambos escolhem lutador/skin e confirmam — a luta inicia sincronizada (~60 Hz / `16 ms`).

### Testar em 2 PCs no mesmo Wi-Fi (LAN)
1. Descubra o IP local do PC que está rodando o servidor (`ipconfig` no Windows ou `hostname -I` no Linux/macOS — ex.: `192.168.0.15`).
2. Libere a porta `3001` no firewall do Windows, se solicitado.
3. No segundo PC, informe `ws://192.168.0.15:3001` no campo **SERVIDOR WEBSOCKET** do modal **ONLINE**.
   > **Atenção:** navegadores bloqueiam `ws://` (sem TLS) vindo de páginas `https://` (`localhost` é exceção). Para LAN sem HTTPS, abra o jogo pelo endereço HTTP local (`http://192.168.0.15:5500`). Em páginas HTTPS (GitHub Pages), `js/network.js` ignora qualquer `ws://` antigo salvo no `localStorage` e usa `wss://mortal-kode-ws.fly.dev`.

---

## 2. Deploy e manutenção no Fly.io (`iad`)

Os arquivos `Dockerfile`, `fly.toml` e `package.json` já estão configurados para o app **`mortal-kode-ws`** na região **`iad`** (a região ativa do Fly.io mais próxima da costa leste do Brasil — `gru` foi descontinuada pelo Fly.io para novas máquinas).

### Cuidados importantes de custo e funcionamento
- **Manter 1 única máquina (`fly scale count 1 --yes`):** obrigatório tanto para as salas em memória (`rooms = new Map()`) quanto para evitar cobrança em dobro.
- **Manter IPv4 compartilhado (grátis):** não aloque IPv4 dedicado (US$ 2/mês à parte).
- **Plano Free (US$ 5/mês com cartão em *Billing*):** sem cartão, o crédito inicial de US$ 1 expira em 7 dias. Atenção ao degrau dos US$ 5: se ultrapassar US$ 5 no mês, a conta migra para *Developer* e cobra o valor integral do mês. Com `auto_stop_machines = "stop"` e `256mb` em `iad`, o uso entre amigos fica bem abaixo desse limite. Configure um alerta de gasto em **Billing** (ex.: US$ 3).

### Deploy manual pela CLI (`flyctl`)
```bash
fly auth login
cd server
fly deploy --remote-only --ha=false --config fly.toml
fly scale count 1 --yes
fly status
fly ips list
```

### Deploy automático via GitHub Actions (recomendado)
O workflow [`.github/workflows/fly-deploy.yml`](../.github/workflows/fly-deploy.yml) valida sintaxe, roda `tests/online.test.js`, publica com `--ha=false` + `scale count 1` e verifica `GET /health` sempre que `server/**` mudar na `main` (ou via **Run workflow**).

1. No painel do Fly.io (**Tokens**), crie um token do tipo **`Deploy one app`** restrito ao app **`mortal-kode-ws`** (não use token de organização no CI).
2. No GitHub (**Settings → Secrets and variables → Actions**), cadastre o secret **`FLY_API_TOKEN`**.
   - Se o token ficar apenas no fork (`pedrolucas2530/mortal-kombate-tads`), lembre de sincronizar a `main` (**Sync fork → Update branch**) antes de rodar o workflow manualmente.

### Alternativa — Render ou Railway
1. Crie um **Web Service** apontando para o repositório com **Root Directory** = `server`, **Build Command** = `npm ci --omit=dev`, **Start Command** = `npm start` e **Health Check Path** = `/health`.
2. Cole a URL `wss://` gerada no modal **ONLINE** do jogo.

---

## 3. Variáveis de ambiente

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `PORT` | `3001` | Porta HTTP/WebSocket escutada pelo servidor |
| `MAX_ROOMS` | `100` | Limite máximo de salas simultâneas em memória |
| `HEARTBEAT_INTERVAL_MS` | `30000` | Intervalo do heartbeat `ping`/`pong` (ms) |
| `CLEANUP_INTERVAL_MS` | `60000` | Intervalo de varredura de salas ociosas (ms) |
| `ROOM_WAITING_TIMEOUT_MS` | `900000` | Tempo máximo aguardando Jogador 2 (15 min) |
| `ROOM_IDLE_TIMEOUT_MS` | `1800000` | Tempo máximo de inatividade com 2 jogadores (30 min) |
