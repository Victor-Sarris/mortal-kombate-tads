# Mortal-Kode — Guia do Servidor Multiplayer (Node.js + ws)

Servidor WebSocket leve para partidas **1v1 online** com salas por código de 4 caracteres.

---

## 1. Rodar localmente (mesmo PC ou Wi-Fi / LAN)

### Pré-requisito
- **Node.js 18+** instalado (`node -v`).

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
- `http://localhost:3001/health` → deve responder `{"ok":true,"rooms":0}`.

### Testar no mesmo PC (2 abas)
1. Abra o jogo em **duas abas** (via Live Server, `python -m http.server 5500` ou GitHub Pages).
2. Na tela de seleção de personagens, clique em **ONLINE** nas duas abas.
3. Mantenha o endereço `ws://localhost:3001`.
4. **Aba 1**: clique em **CRIAR SALA (P1)** e copie o código de 4 caracteres (ex.: `MK4A`).
5. **Aba 2**: digite o código e clique em **ENTRAR (P2)**.
6. **Aba 1**: feche o modal e confirme os lutadores — a luta começa sincronizada nas duas abas.

### Testar em 2 PCs no mesmo Wi-Fi (LAN)
1. Descubra o IP local do PC que está rodando o servidor (`ipconfig` no Windows ou `hostname -I` no Linux/macOS — ex.: `192.168.0.15`).
2. Libere a porta `3001` no firewall do Windows, se solicitado.
3. No segundo PC, coloque `ws://192.168.0.15:3001` no campo **SERVIDOR WEBSOCKET** do modal **ONLINE**.
   > **Atenção:** navegadores bloqueiam `ws://` (sem TLS) vindo de páginas `https://` para IPs da rede local (`localhost` é exceção). Para LAN sem HTTPS, abra o jogo pelo endereço HTTP local (`http://192.168.0.15:5500`). Para usar direto no GitHub Pages (`https://`), faça o deploy com `wss://` abaixo.

---

## 2. Subir o servidor na nuvem (jogar pela internet via GitHub Pages)

### Opção A — Fly.io em São Paulo (`gru`, recomendado para ping baixo)

Os arquivos `Dockerfile` e `fly.toml` já estão prontos dentro de `server/`.

1. Instale a CLI do Fly.io (`https://fly.io/docs/flyctl/install/`) e faça login:
   ```bash
   fly auth login
   ```
2. Entre na pasta `server/` e crie/suba o app (troque o nome `app` no `fly.toml` se `mortal-kode-ws` já estiver em uso):
   ```bash
   cd server
   fly launch --no-deploy --copy-config
   fly deploy
   ```
3. Ao finalizar, o Fly exibirá a URL pública (ex.: `https://seu-app.fly.dev`).
4. No jogo (inclusive no GitHub Pages), abra **ONLINE** e informe:
   ```text
   wss://seu-app.fly.dev
   ```
   *(Sempre use `wss://` quando o servidor estiver em HTTPS.)*

### Opção B — Render ou Railway (deploy direto pelo GitHub)

1. Crie um novo **Web Service** apontando para o repositório `mortal-kombate-tads`.
2. Configure:
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
   - **Variável de ambiente**: a plataforma injeta `PORT` automaticamente (`server.js` já lê `process.env.PORT`).
3. Depois do deploy, pegue a URL gerada (`https://seu-servico.onrender.com` ou `.up.railway.app`) e conecte no jogo usando `wss://`:
   ```text
   wss://seu-servico.onrender.com
   ```
   *(No plano gratuito do Render, a primeira conexão pode levar ~30s se o serviço tiver hibernado.)*

---

## 3. Variáveis de ambiente

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `PORT` | `3001` | Porta HTTP/WebSocket escutada pelo servidor |
