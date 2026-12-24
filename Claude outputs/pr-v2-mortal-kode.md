# V2 do Mortal Kode

O que foi adicionado:

- Novos personagens e correções de sprites:

<img width="758" height="366" alt="image" src="https://github.com/user-attachments/assets/8d6ead3f-9e72-48cc-abda-76fc42fe856b" />

## Novos personagens

O elenco passa de 2 para 7 lutadores. Cada personagem novo tem 11 animações (54 frames), retrato e preview.

| Slot | Personagem | Especial |
| ---- | ---------- | -------- |
| 03 | **Isac** | Golpe da Raposa |
| 04 | **Jamily** | Rajada Verde |
| 05 | **Izaque** | Loop Nerd |
| 06 | **Yasmim** | Rajada Rubra |
| 07 | **Pedro Lucas** | Macaxera |

## Correções de sprites

**Sarrís**
- Remove textos da prancha e pedaços de quadros vizinhos que apareciam nos frames.
- Corrige o soco, que estava cortado, e o chute, que estava dividido em dois quadros.
- Adiciona o 5º quadro da animação de vitória.

**Sabrina**
- Corrige cortes na cabeça e nos braços e remove a sombra em volta do contorno.
- Corrige o especial, que deslocava a personagem para o lado.
- Deixa o preview com fundo transparente.

**Padronização**
- Todos os frames de luta agora têm 128 px de altura, com os pés na base e o quadril centralizado. Assim, o lutador não muda de tamanho nem de posição entre as animações.

## Outras mudanças

- Novos retratos para os lutadores na tela de seleção.
- Cadastro dos novos personagens em `js/characterRoster.js`.

## Como testar

1. Rodar o projeto com um servidor local (`python -m http.server 5500`) e abrir `http://localhost:5500`.
2. Conferir se os 7 lutadores aparecem na tela de seleção, com retrato e preview.
3. Lutar com os personagens novos, o Sarrís e a Sabrina, testando soco, chute, especial, defesa, pulo e agachamento.
4. Terminar uma luta para ver as animações de vitória e derrota.

## Observação

As bolas de energia já estão nas pastas `projectile/`, mas o jogo ainda não usa projéteis.
