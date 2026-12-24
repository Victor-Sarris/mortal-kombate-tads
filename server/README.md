# Mortal-Kode — Servidor Multiplayer MVP (Node.js + ws)

Servidor WebSocket leve para partidas 1v1 em salas com código de 4 caracteres.

## Como rodar localmente

```bash
cd server
npm install
npm start
```

O servidor sobe em `ws://localhost:3001` (endpoint de saúde em `http://localhost:3001/health`).

## Como testar com 2 jogadores no mesmo PC
1. Inicie o servidor (`npm start`).
2. Abra o jogo em **duas abas** do navegador.
3. Na tela de seleção de personagens, clique em **ONLINE** nas duas abas.
4. Na Aba 1, clique em **CRIAR SALA (P1)** e copie o código (ex.: `MK4A`).
5. Na Aba 2, digite o código e clique em **ENTRAR (P2)**.
6. Na Aba 1, confirme os personagens e a luta começa sincronizada nas duas abas!

## Próximo passo (Deploy em São Paulo)
Para jogar pela internet com ping baixo (~40 ms), suba a pasta `server/` no **Fly.io** (região `gru`), **Railway** ou VPS e informe `wss://seu-servidor` no campo de servidor do modal **ONLINE**.
